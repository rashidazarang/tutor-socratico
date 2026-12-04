import { SYSTEM_PROMPT } from './prompt.mjs';

export const MAX_BODY_BYTES = 4_200_000;

const providers = Object.freeze({
  openai: { model: 'gpt-5.4-mini', url: 'https://api.openai.com/v1/chat/completions' },
  anthropic: { model: 'claude-haiku-5-5', url: 'https://api.anthropic.com/v1/messages' },
  deepseek: { model: 'deepseek-flash', url: 'https://api.deepseek.com/chat/completions' }
});
const jpegPrefix = 'data:image/jpeg;base64,';

export class TutorError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function readText(value, max) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) {
    throw new TutorError(400, 'Revisa la longitud del mensaje y del material que agregaste.');
  }
  return value.trim();
}

function readPhoto(photo, seen) {
  if (!Number.isInteger(photo?.id) || photo.id < 1 || photo.id > 10 || seen.has(photo.id)) {
    throw new TutorError(400, 'Cada foto necesita un número único entre 1 y 10 dentro del hilo.');
  }
  if (typeof photo.data !== 'string' || !photo.data.startsWith(jpegPrefix + '/9j/')) {
    throw new TutorError(400, 'Agrega una fotografía JPEG legible desde el dispositivo.');
  }
  const base64 = photo.data.slice(jpegPrefix.length);
  if (base64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw new TutorError(400, 'La fotografía llegó incompleta. Vuelve a agregarla.');
  }
  seen.add(photo.id);
  return { id: photo.id, data: photo.data, transcript: readText(photo.transcript, 16_000) };
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > 200) {
    throw new TutorError(400, 'Envía entre 1 y 200 mensajes en esta consulta.');
  }
  if (messages[0]?.role !== 'user' || messages.at(-1)?.role !== 'user') {
    throw new TutorError(400, 'El hilo debe empezar y terminar con un mensaje del estudiante.');
  }
  const seen = new Set();
  return messages.map(entry => {
    if (!entry || !['user', 'assistant'].includes(entry.role)) {
      throw new TutorError(400, 'El hilo contiene un tipo de mensaje desconocido.');
    }
    const text = readText(entry.text, 16_000);
    const excerpt = readText(entry.excerpt, 40_000);
    const photos = entry.photos ?? [];
    if (!Array.isArray(photos) || photos.length + seen.size > 10) {
      throw new TutorError(400, 'Puedes utilizar hasta diez fotos por hilo.');
    }
    if (entry.role === 'assistant' && (photos.length || excerpt)) {
      throw new TutorError(400, 'Adjunta el material en un mensaje del estudiante.');
    }
    if (!text && !excerpt && !photos.length) {
      throw new TutorError(400, 'Escribe tu duda, agrega un fragmento o elige una foto.');
    }
    return { role: entry.role, text, excerpt, photos: photos.map(photo => readPhoto(photo, seen)) };
  });
}

function contentFor(message, anthropic) {
  if (message.role === 'assistant') return message.text;
  const parts = [];
  if (message.text) parts.push({ type: 'text', text: message.text });
  if (message.excerpt) parts.push({ type: 'text', text: 'Fragmento aportado por el estudiante:\n' + message.excerpt });
  for (const photo of message.photos) {
    const caption = 'Foto ' + photo.id + (photo.transcript ? '\nAnotación del estudiante: ' + photo.transcript : '');
    parts.push({ type: 'text', text: caption });
    if (anthropic) {
      parts.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: photo.data.slice(jpegPrefix.length) } });
    } else {
      parts.push({ type: 'image_url', image_url: { url: photo.data, detail: 'high' } });
    }
  }
  return parts;
}

function providerError(status) {
  if (status === 401 || status === 403) return new TutorError(status, 'El proveedor rechazó la clave o el acceso al modelo. Revisa la conexión.');
  if (status === 402) return new TutorError(402, 'El proveedor indica que debes revisar el saldo de tu cuenta.');
  if (status === 404) return new TutorError(502, 'El modelo no está disponible para esta cuenta. Puedes elegir otro proveedor.');
  if (status === 429) return new TutorError(429, 'Alcanzaste un límite del proveedor. Revisa tu cuota o inténtalo más tarde.');
  if (status === 400 || status === 413 || status === 422) return new TutorError(422, 'El proveedor no pudo procesar este hilo. Revisa el tamaño y formato del material.');
  return new TutorError(502, 'El proveedor no pudo responder en este momento. Inténtalo de nuevo.');
}

export async function askTutor(input, key, { fetchImpl = fetch, signal } = {}) {
  if (typeof input?.provider !== 'string' || !Object.hasOwn(providers, input.provider)) {
    throw new TutorError(400, 'Elige uno de los proveedores disponibles.');
  }
  const { model, url } = providers[input.provider];
  const anthropic = input.provider === 'anthropic';
  const messages = normalizeMessages(input.messages).map(message => ({
    role: message.role,
    content: contentFor(message, anthropic)
  }));
  const headers = { 'Content-Type': 'application/json' };
  const body = { model, messages };
  if (anthropic) {
    headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    Object.assign(body, { system: SYSTEM_PROMPT, max_tokens: 1800, output_config: { effort: 'low' } });
  } else {
    headers.Authorization = 'Bearer ' + key;
    body.messages.unshift({ role: 'system', content: SYSTEM_PROMPT });
    if (input.provider === 'openai') {
      Object.assign(body, { max_completion_tokens: 1800, reasoning_effort: 'none', store: false });
    } else {
      Object.assign(body, { max_tokens: 1800, thinking: { type: 'disabled' } });
    }
  }

  const deadline = AbortSignal.timeout(50_000);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  let result;
  try {
    const response = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: requestSignal });
    if (!response.ok) {
      await response.body?.cancel();
      throw providerError(response.status);
    }
    result = await response.json();
  } catch (error) {
    if (error instanceof TutorError) throw error;
    if (deadline.aborted) throw new TutorError(504, 'El proveedor tardó demasiado. Puedes reintentar el mensaje.');
    throw new TutorError(502, 'Se interrumpió la conexión con el proveedor. Puedes reintentar el mensaje.');
  }
  const completion = result?.choices?.[0];
  if (result?.stop_reason === 'max_tokens' || completion?.finish_reason === 'length') {
    throw new TutorError(502, 'El proveedor alcanzó su límite de respuesta. Intenta una pregunta más concreta.');
  }
  const reply = anthropic
    ? result?.content?.filter(part => part.type === 'text').map(part => part.text).join('\n')
    : completion?.message?.content ?? completion?.message?.refusal;
  if (typeof reply !== 'string' || !reply.trim()) throw new TutorError(502, 'El proveedor no devolvió texto. Puedes reformular la pregunta.');
  return { text: reply.trim(), model };
}
