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
    crear('button', t("Nuevo aviso"), () => { ver('avisos'); limpiarAviso(); $('avisoCliente').value = c.id; abrirForm(true); }),
    crear('button', t("Historial"), async () => {
      const abierta = li.querySelector('.hist');
      if (abierta) return abierta.remove();
      const lista = (await leer('avisos')).filter(a => a.clienteId === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
      const d = document.createElement('div');
      d.className = 'hist';
      d.append(...(lista.length ? lista.map(a => crear('p', fechaCorta(a.fecha) + ' - ' + a.descripcion + ' - ' + t(a.estado) + ' - ' + dinero(calcular(a), a.moneda))) : [crear('p', t('Sin trabajos.'))]));
      li.append(d);
    }),
    crear('button', t("Editar"), () => {
      ['id', 'nombre', 'telefono', 'direccion'].forEach(k => $(k).value = c[k]);
      $('tituloForm').textContent = t("Editar cliente");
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

$('cancelar').onclick = () => { limpiar(); ver('avisos'); scrollTo(0, 0); };
$('buscar').oninput = mostrarClientes;

const crearCopia = async () => JSON.stringify({ app: 'FontaPro', clientes: await leer('clientes'), avisos: await leer('avisos'), precios: leerPrecios(),
    ajustes: Object.fromEntries([...CAMPOS.map(c => 'fontapro-' + c), 'fontapro-yo', 'fontapro-logo'].map(k => [k, ajuste(k)])) });

$('exportar').onclick = async () => {
  const datos = await crearCopia();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([datos], { type: 'application/json' }));
  a.download = 'fontapro-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  try { localStorage.setItem('fontapro-copia', Date.now()); } catch (e) {}
  $('recordar').hidden = true;
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

$('compartirCopia').onclick = async () => {
  const archivo = new File([await crearCopia()], 'fontapro-' + new Date().toISOString().slice(0, 10) + '.json', { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); try { localStorage.setItem('fontapro-copia', Date.now()); } catch (e) {} $('recordar').hidden = true; return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  $('exportar').click();
};

$('logo').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = new Image();
    img.src = URL.createObjectURL(f);
    await img.decode();
    const k = Math.min(1, 240 / Math.max(img.width, img.height));
    const l = document.createElement('canvas');
    l.width = Math.round(img.width * k); l.height = Math.round(img.height * k);
    l.getContext('2d').drawImage(img, 0, 0, l.width, l.height);
    localStorage.setItem('fontapro-logo', l.toDataURL('image/png'));
    avisar(t('Logo guardado.'));
  } catch (err) { avisar(t('No se pudo leer esa foto.')); }
  e.target.value = '';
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
