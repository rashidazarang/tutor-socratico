const dbName = 'tutor-socratico-v1';
let connection;
function database() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sessions');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

// Only this explicitly selected conversation is retained. Keys never enter this module.
async function operation(mode, callback) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', mode);
    const request = callback(tx.objectStore('sessions'));
    tx.oncomplete = () => resolve(request?.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Almacenamiento no disponible'));
  });
}
export const loadSession = () => operation('readonly', store => store.get('saved'));
export async function writeSession(snapshot, expectedRevision) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    const store = tx.objectStore('sessions');
    const current = store.get('saved');
    const revision = expectedRevision + 1;
    let conflict = false;
    current.onsuccess = () => {
      if ((current.result?.revision || 0) !== expectedRevision) {
        conflict = true;
        tx.abort();
        return;
      }
      // Keep a revision even on deletion so a previously open tab cannot resurrect old photos.
      store.put({ ...snapshot, revision }, 'saved');
    };
    tx.oncomplete = () => resolve(revision);
    tx.onabort = tx.onerror = () => reject(conflict ? new DOMException('La sesión guardada cambió en otra pestaña.', 'InvalidStateError') : tx.error);
  });
}

export function parseReply(raw) {
  const match = /(?:^|\n)\s*SUGERENCIAS:\s*(\[[^\n]*\])\s*$/i.exec(raw);
  const suggestions = ['Dame una pista', 'Explícamelo', 'Probemos otro caso'];
  const body = raw.replace(/(?:^|\n)\s*SUGERENCIAS:.*$/is, '').trim();
  if (match) {
    try {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed)) {
        const clean = [...new Set(parsed.filter(s => typeof s === 'string' && s.trim() && s.length <= 70).map(s => s.trim()))].slice(0,3);
        if (clean.length) return { text: body, suggestions: clean };
      }
    } catch { /* Keep readable tutor text if the provider omits or misformats the controls. */ }
  }
  return { text: body, suggestions };
}

// Keep the original goal, every source-bearing turn, and the latest conversation in long sessions.
export function contextFor(turns) {
  const keep = turns.filter((t, i) => i === 0 || i >= turns.length-80 || t.excerpt || t.photos?.length);
  const messages = keep.map(({role,text,excerpt,photos}) => ({
    role, text, ...(excerpt ? {excerpt} : {}),
    ...(photos?.length ? {photos: photos.map(({id,data,transcript}) => ({id,data,transcript}))} : {})
  }));
  if (messages.length > 200) throw new Error('La sesión alcanzó el límite de contexto. Inicia una nueva con las fuentes que quieras seguir estudiando.');
  return messages;
}
