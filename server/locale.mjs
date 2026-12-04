const errors = {
  bodySize: ['El material supera el tamaño admitido. Reduce el texto o el tamaño de las fotos.', 'The material is too large. Shorten the text or use smaller photos.'],
  json: ['No se pudo leer el mensaje. Vuelve a enviarlo.', 'The message could not be read. Please send it again.'],
  method: ['Usa POST para enviar un mensaje.', 'Use POST to send a message.'],
  crossSite: ['Abre el tutor en su sitio para enviar un mensaje.', 'Open the tutor on its own site to send a message.'],
  mediaType: ['El mensaje debe enviarse como JSON.', 'Send the message as JSON.'],
  key: ['Conecta la clave API del proveedor antes de empezar.', 'Connect your provider API key before you start.'],
  locale: ['Elige español o inglés como idioma del tutor.', 'Choose Spanish or English as the tutor language.'],
  internal: ['No se pudo completar la solicitud.', 'The request could not be completed.'],
  textLength: ['Revisa la longitud del mensaje y del material que agregaste.', 'Check the length of your message and study material.'],
  photoId: ['Cada foto necesita un número único entre 1 y 10 dentro del hilo.', 'Each photo needs a unique number from 1 to 10 in this chat.'],
  photoFormat: ['Agrega una fotografía JPEG legible desde el dispositivo.', 'Add a readable JPEG photo from your device.'],
  photoIncomplete: ['La fotografía llegó incompleta. Vuelve a agregarla.', 'The photo was incomplete. Add it again.'],
  messageCount: ['Envía entre 1 y 200 mensajes en esta consulta.', 'Send between 1 and 200 messages in this request.'],
  conversation: ['El hilo debe empezar y terminar con un mensaje del estudiante.', 'The chat must begin and end with a learner message.'],
  role: ['El hilo contiene un tipo de mensaje desconocido.', 'The chat contains an unknown message type.'],
  photoCount: ['Puedes utilizar hasta diez fotos por hilo.', 'You can use up to ten photos in each chat.'],
  userMaterial: ['Adjunta el material en un mensaje del estudiante.', 'Attach study material to a learner message.'],
  empty: ['Escribe tu duda, agrega un fragmento o elige una foto.', 'Write your question, add an excerpt, or choose a photo.'],
  provider: ['Elige uno de los proveedores disponibles.', 'Choose one of the available providers.'],
  providerAuth: ['El proveedor rechazó la clave o el acceso al modelo. Revisa la conexión.', 'Your provider rejected the key or access to the model. Check your connection settings.'],
  balance: ['El proveedor indica que debes revisar el saldo de tu cuenta.', 'Your provider asks you to check your account balance.'],
  model: ['El modelo no está disponible para esta cuenta. Puedes elegir otro proveedor.', 'This model is unavailable for your account. You can choose another provider.'],
  quota: ['Alcanzaste un límite del proveedor. Revisa tu cuota o inténtalo más tarde.', 'You reached a provider limit. Check your quota or try again later.'],
  rejected: ['El proveedor no pudo procesar este hilo. Revisa el tamaño y formato del material.', 'Your provider could not process this chat. Check the size and format of your material.'],
  upstream: ['El proveedor no pudo responder en este momento. Inténtalo de nuevo.', 'Your provider could not respond. Please try again.'],
  timeout: ['El proveedor tardó demasiado. Puedes reintentar el mensaje.', 'Your provider took too long to respond. You can retry this message.'],
  interrupted: ['Se interrumpió la conexión con el proveedor. Puedes reintentar el mensaje.', 'The provider connection was interrupted. You can retry this message.'],
  truncated: ['El proveedor alcanzó su límite de respuesta. Intenta una pregunta más concreta.', 'The provider reached its response limit. Try a more specific question.'],
  noText: ['El proveedor no devolvió texto. Puedes reformular la pregunta.', 'The provider returned no text. Try rephrasing the question.']
};

export class TutorError extends Error {
  constructor(status, code) {
    super(errors[code][0]);
    this.status = status;
    this.code = code;
  }
}

export function errorText(code, locale) {
  return errors[code][locale === 'en' ? 1 : 0];
}

export function readLocale(input) {
  if (input === undefined) return 'es';
  if (input === 'en' || input === 'es') return input;
  throw new TutorError(400, 'locale');
}

// Used for failures before a language can be read from the JSON.
export function headerLocale(header = '') {
  for (const preference of header.toLowerCase().split(',')) {
    const match = /^\s*(en|es)(?:[-;]|$)/.exec(preference.trim());
    if (match) return match[1];
  }
  return 'es';
}
