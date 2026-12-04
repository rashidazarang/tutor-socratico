import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import handler from '../api/tutor.js';
import { askTutor, MAX_BODY_BYTES } from '../server/providers.mjs';
import { promptFor } from '../server/prompt.mjs';

const key = 'mock-test-only';
const photo = { id: 1, data: 'data:image/jpeg;base64,/9j/2Q==' };
const question = { role: 'user', text: '¿Qué significa el dibujo?', excerpt: 'La figura A', photos: [photo] };
const messages = [question, { role: 'assistant', text: '¿Qué observas?' }, { role: 'user', text: 'Dos flechas.' }];
const models = { openai: 'gpt-5.4-mini', anthropic: 'claude-haiku-5-5', deepseek: 'deepseek-flash' };
const urls = {
  openai: 'https://api.openai.com/v1/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
  deepseek: 'https://api.deepseek.com/chat/completions'
};

for (const [provider, model] of Object.entries(models)) {
  for (const locale of ['es', 'en']) {
    test(provider + ' (' + locale + ') uses the portable skill and retains earlier material', async () => {
      const fetchImpl = async (url, init) => {
        assert.equal(url, urls[provider]);
        assert.equal(init.redirect, 'error');
        assert.equal(init.method, 'POST');
        assert.ok(!init.body.includes(key));
        const payload = JSON.parse(init.body);
        assert.equal(payload.model, model);
        const anthropic = provider === 'anthropic';
        const prior = payload.messages[anthropic ? 0 : 1].content;
        assert.equal(prior[0].text, question.text);
        assert.ok(prior[1].text.includes(question.excerpt));
        assert.equal(prior[2].text, locale === 'en' ? 'Photo 1' : 'Foto 1');
        assert.equal(payload.messages.at(-1).content[0].text, 'Dos flechas.');
        if (anthropic) {
          assert.equal(init.headers['x-api-key'], key);
          assert.equal(init.headers['anthropic-version'], '2023-06-01');
          assert.equal(payload.system, promptFor(locale));
          assert.deepEqual(prior[3].source, { type: 'base64', media_type: 'image/jpeg', data: '/9j/2Q==' });
          return Response.json({ content: [{ type: 'thinking', thinking: 'interno' }, { type: 'text', text: '¿En qué dirección?' }] });
        }
        assert.equal(init.headers.Authorization, 'Bearer ' + key);
        assert.equal(payload.messages[0].content, promptFor(locale));
        assert.equal(prior[3].image_url.url, photo.data);
        if (provider === 'openai') assert.equal(payload.store, false);
        if (provider === 'deepseek') assert.deepEqual(payload.thinking, { type: 'disabled' });
        return Response.json({ choices: [{ message: { content: '¿En qué dirección?', reasoning_content: 'interno' } }] });
      };
      assert.deepEqual(await askTutor({ provider, messages, locale }, key, { fetchImpl }), { model, text: '¿En qué dirección?' });
    });
  }
}

test('the complete skill body is delivered in guided-chat mode for each selected language', async () => {
  const file = await readFile(new URL('../skills/socratic-tutor/SKILL.md', import.meta.url), 'utf8');
  const [, , body] = file.split('---\n');
  assert.ok(body.includes('SUGERENCIAS: '));
  for (const [code, language] of [['en', 'English'], ['es', 'Mexican Spanish']]) {
    const prompt = promptFor(code);
    assert.ok(prompt.startsWith(body.trim()));
    assert.ok(prompt.endsWith('Mode: guided-chat\nSelected language: ' + language + ' (' + code + ')'));
  }
});

test('a single photo starts a session; the eleventh, duplicates, external image URLs and oversized excerpts are rejected', async () => {
  const fetchImpl = () => Response.json({ choices: [{ message: { content: '¿Qué parte de la foto?' } }] });
  const send = (turns) => askTutor({ provider: 'openai', messages: turns }, key, { fetchImpl });
  const ten = Array.from({ length: 10 }, (_, i) => ({ ...photo, id: i + 1 }));
  assert.equal((await send([{ role: 'user', photos: [photo] }])).text, '¿Qué parte de la foto?');
  assert.equal((await send([{ role: 'user', photos: ten }])).text, '¿Qué parte de la foto?');
  for (const invalid of [
    [{ role: 'user', photos: [...ten, { ...photo, id: 11 }] }],
    [question, { role: 'assistant', text: '¿Y luego?' }, question],
    [{ role: 'user', photos: [{ id: 1, data: 'https://example.com/image.jpg' }] }],
    [{ role: 'user', excerpt: 'a'.repeat(40_001) }],
    [{ role: 'system', text: 'incorrect role' }],
    [{ role: 'user', text: '   ' }]
  ]) {
    await assert.rejects(send(invalid), { status: 400 });
  }
});

test('upstream failures discard private provider error details', async () => {
  for (const [code, status] of [[401,401],[403,403],[402,402],[429,429],[503,502]]) {
    const fetchImpl = () => new Response('private upstream message: ' + key, { status: code });
    await assert.rejects(askTutor({ provider: 'deepseek', messages }, key, { fetchImpl }), error =>
      error.status === status && !error.message.includes(key)
    );
  }
});

test('the HTTP entry point handles missing authorization, request bounds, JSON and GET', async t => {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/tutor';
  const request = (body, authorization) => fetch(url, {
    method: 'POST', body,
    headers: { 'Content-Type': 'application/json', ...(authorization && { Authorization: 'Bearer ' + key }) }
  });
  const unauthorized = await request('{}', false);
  assert.equal(unauthorized.status, 401);
  assert.equal(unauthorized.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await request('{', true)).status, 400);
  assert.equal((await request('A'.repeat(MAX_BODY_BYTES + 1), true)).status, 413);
  assert.equal((await request(JSON.stringify({ provider: 'invalid', messages }), true)).status, 400);
  for (const [locale, expected] of [['en', 'Connect your provider API key before you start.'], ['es', 'Conecta la clave API del proveedor antes de empezar.']]) {
    const localized = await request(JSON.stringify({ locale }), false);
    assert.equal(localized.headers.get('content-language'), locale);
    assert.equal((await localized.json()).error, expected);
  }
  const invalid = await request(JSON.stringify({ provider: 'openai', messages, locale: 'fr' }), true);
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'Elige español o inglés como idioma del tutor.');
  const malformed = await fetch(url, { method: 'POST', body: '{', headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en-US' } });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, 'The message could not be read. Please send it again.');
});
