const $ = id => document.getElementById(id);
const avisar = texto => { $('mensaje').textContent = texto; alert(texto); };

function crear(etiqueta, texto, alPulsar) {
  const e = document.createElement(etiqueta);
  e.textContent = texto;
  if (alPulsar) e.onclick = alPulsar;
  return e;
}

async function mostrarClientes() {
  const filtro = $('buscar').value.toLowerCase();
  const clientes = (await leer('clientes'))
    .filter(c => (c.nombre + ' ' + c.telefono).toLowerCase().includes(filtro))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  $('lista').replaceChildren(...clientes.map(tarjeta));
  if (!clientes.length) $('lista').append(crear('li', filtro ? t("Sin resultados.") : t("Aún no hay clientes. Guarda el primero arriba.")));
}

function tarjeta(c) {
  const li = document.createElement('li');
  li.append(crear('strong', c.nombre), crear('p', [c.telefono, c.direccion].filter(Boolean).join(', ')));
  if (c.telefono) {
    const a = crear('a', t("Llamar"));
    a.href = 'tel:' + c.telefono;
    li.append(a);
  }
  li.append(
    crear('button', t("Editar"), () => {
      ['id', 'nombre', 'telefono', 'direccion'].forEach(k => $(k).value = c[k]);
      $('tituloForm').textContent = t("Editar cliente");
      $('cancelar').hidden = false;
      scrollTo(0, 0);
    }),
    crear('button', t("Borrar"), async () => {
      if (!confirm(t("¿Borrar a ") + c.nombre + '?')) return;
      if ((await leer('avisos')).some(a => a.clienteId === c.id)) return avisar(t("Este cliente tiene avisos. Bórralos primero."));
      await borrar('clientes', c.id);
      limpiar();
      mostrarClientes();
    })
  );
  return li;
}

function limpiar() {
  $('formulario').reset();
  $('id').value = '';
  $('tituloForm').textContent = t("Nuevo cliente");
  $('cancelar').hidden = true;
}

$('formulario').onsubmit = async e => {
  e.preventDefault();
  const nombre = $('nombre').value.trim();
  if (!nombre) return avisar('Escribe el nombre del cliente.');
  try {
    await guardar('clientes', {
      id: $('id').value || nuevoId(),
      nombre,
      telefono: $('telefono').value.trim(),
      direccion: $('direccion').value.trim()
    });
    limpiar();
    mostrarClientes();
    mostrarAvisos();
  } catch (err) {
    avisar('No se pudo guardar. Revisa el espacio libre del teléfono.');
  }
};

$('cancelar').onclick = limpiar;
$('buscar').oninput = mostrarClientes;

$('exportar').onclick = async () => {
  const datos = JSON.stringify({ app: 'FontaPro', clientes: await leer('clientes'), avisos: await leer('avisos'), precios: leerPrecios(),
    ajustes: Object.fromEntries([...CAMPOS.map(c => 'fontapro-' + c), 'fontapro-yo'].map(k => [k, ajuste(k)])) });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([datos], { type: 'application/json' }));
  a.download = 'fontapro-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  try { localStorage.setItem('fontapro-copia', Date.now()); } catch (e) {}
  $('recordar').hidden = true;
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

$('importar').onchange = async e => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  try {
    const datos = JSON.parse(await archivo.text());
    const validos = datos.app === 'FontaPro' && Array.isArray(datos.clientes) &&
      datos.clientes.every(c => c.id && typeof c.nombre === 'string');
    if (!validos) throw new Error();
    for (const c of datos.clientes) await guardar('clientes', { telefono: '', direccion: '', ...c });
    for (const a of datos.avisos || []) await guardar('avisos', a);
    if (Array.isArray(datos.precios) && datos.precios.length) escribirPrecios(datos.precios);
    Object.entries(datos.ajustes || {}).forEach(([k, v]) => { if (k.startsWith('fontapro-') && v) localStorage.setItem(k, v); });
    CAMPOS.forEach(c => $(c).value = ajuste('fontapro-' + c));
    await mostrarAvisos();
    await mostrarClientes();
    avisar('Copia importada: ' + datos.clientes.length + ' clientes.');
  } catch (err) {
    avisar('Ese archivo no es una copia válida de FontaPro.');
  }
  e.target.value = '';
};

mostrarClientes().catch(() => avisar('No se pudo abrir la base de datos. Usa Chrome, sin modo incógnito.'));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => $('estado').textContent = t("Lista sin conexión"))
    .catch(() => $('estado').textContent = t("Solo con conexión"));
}

leer('clientes').then(c => { $('recordar').hidden = !c.length || Date.now() - Number(ajuste('fontapro-copia')) < 7 * 86400000; });
