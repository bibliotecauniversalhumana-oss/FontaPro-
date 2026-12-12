// Base de datos con IndexedDB, sin librerías externas
const abrirDB = new Promise((ok, mal) => {
  const p = indexedDB.open('FontaProDB', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('clientes', { keyPath: 'id' });
  p.onsuccess = () => ok(p.result);
  p.onerror = () => mal(p.error);
});

async function operar(modo, accion) {
  const db = await abrirDB;
  return new Promise((ok, mal) => {
    const t = db.transaction('clientes', modo);
    const r = accion(t.objectStore('clientes'));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

const leerClientes = () => operar('readonly', s => s.getAll());
const guardarCliente = c => operar('readwrite', s => s.put(c));
const borrarCliente = id => operar('readwrite', s => s.delete(id));
const guardarVarios = lista => operar('readwrite', s => { lista.forEach(c => s.put(c)); });
