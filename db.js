// Base de datos con IndexedDB, sin librerías externas
const abrirDB = new Promise((ok, mal) => {
  const p = indexedDB.open('FontaProDB', 2);
  p.onupgradeneeded = () => ['clientes', 'avisos'].forEach(n => {
    if (!p.result.objectStoreNames.contains(n)) p.result.createObjectStore(n, { keyPath: 'id' });
  });
  p.onsuccess = () => ok(p.result);
  p.onerror = () => mal(p.error);
});

async function operar(tabla, modo, accion) {
  const db = await abrirDB;
  return new Promise((ok, mal) => {
    const t = db.transaction(tabla, modo);
    const r = accion(t.objectStore(tabla));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

const leer = tabla => operar(tabla, 'readonly', s => s.getAll());
const guardar = (tabla, dato) => operar(tabla, 'readwrite', s => s.put(dato));
const borrar = (tabla, id) => operar(tabla, 'readwrite', s => s.delete(id));
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
