import { askTutor, MAX_BODY_BYTES } from '../server/providers.mjs';
import { errorText, headerLocale, readLocale, TutorError } from '../server/locale.mjs';

function checkSize(bytes) {
  if (bytes > MAX_BODY_BYTES) throw new TutorError(413, 'bodySize');
}

async function readInput(request) {
  checkSize(Number(request.headers['content-length']));
  let raw;
  try {
    raw = request.body;
  } catch (error) {
    // Vercel may parse the body lazily when this property is read.
    if (error instanceof SyntaxError || error?.statusCode === 400) throw new TutorError(400, 'json');
    throw error;
  }
  if (raw == null) {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.length;
      checkSize(bytes);
      chunks.push(buffer);
    }
    raw = Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(raw)) {
    checkSize(raw.length);
    raw = raw.toString('utf8');
  }
  if (typeof raw !== 'string') {
    checkSize(Buffer.byteLength(JSON.stringify(raw)));
    return raw;
  }
  checkSize(Buffer.byteLength(raw));
  try { return JSON.parse(raw); }
  catch { throw new TutorError(400, 'json'); }
}

export default async function handler(request, response) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  const controller = new AbortController();
  let locale = headerLocale(request.headers['accept-language']);
  const abort = () => controller.abort();
  response.once('close', abort);
  try {
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      throw new TutorError(405, 'method');
    }
    if (request.headers['sec-fetch-site'] === 'cross-site') throw new TutorError(403, 'crossSite');
    if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new TutorError(415, 'mediaType');
    }
    const input = await readInput(request);
    locale = readLocale(input?.locale);
    const match = /^Bearer ([\x21-\x7e]{1,2048})$/i.exec(request.headers.authorization || '');
    if (!match) throw new TutorError(401, 'key');
    const result = await askTutor(input, match[1], { signal: controller.signal });
    response.setHeader('Content-Language', locale);
    response.statusCode = 200;
    response.end(JSON.stringify(result));
  } catch (error) {
    if (response.destroyed) return;
    response.statusCode = error instanceof TutorError ? error.status : 500;
    response.setHeader('Content-Language', locale);
    response.end(JSON.stringify({ error: errorText(error instanceof TutorError ? error.code : 'internal', locale) }));
  } finally {
    response.removeListener('close', abort);
  }
}
