const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let materiales = [];
let fotos = {};

// Reduce la foto para que ocupe poco
function reducir(archivo) {
  return new Promise((ok, mal) => {
    const img = new Image();
    const url = URL.createObjectURL(archivo);
    img.onload = () => {
      const escala = Math.min(1, 900 / Math.max(img.width, img.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(img.width * escala);
      lienzo.height = Math.round(img.height * escala);
      lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
      URL.revokeObjectURL(url);
      ok(lienzo.toDataURL('image/jpeg', 0.65));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(); };
    img.src = url;
  });
}

function pintarFotos() {
  $('vistaFotos').replaceChildren(...[['antes', 'Antes'], ['despues', 'Después']]
    .filter(([k]) => fotos[k])
    .map(([k, titulo]) => {
      const caja = document.createElement('figure');
      caja.style.margin = '0 0 12px';
      const img = document.createElement('img');
      img.src = fotos[k];
      img.alt = 'Foto de ' + titulo.toLowerCase();
      img.style.width = '100%';
      const quitar = crear('button', 'Quitar foto', () => { delete fotos[k]; pintarFotos(); });
      quitar.type = 'button';
      caja.append(crear('figcaption', titulo), img, quitar);
      return caja;
    }));
}

[['fotoAntes', 'antes'], ['fotoDespues', 'despues']].forEach(([id, k]) => {
  $(id).onchange = async e => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    try { fotos[k] = await reducir(archivo); pintarFotos(); }
    catch (err) { avisar('No se pudo leer esa foto.'); }
    e.target.value = '';
  };
});
let pagos = [];
const pagado = a => (a.pagos || []).reduce((s, p) => s + p.monto, 0);
const falta = a => Math.max(0, Math.round((calcular(a) - pagado(a)) * 100) / 100);

function pintarPagos() {
  $('pagosHechos').textContent = pagos.length
    ? pagos.map(p => p.fecha.split('-').reverse().join('/') + ': ' + dinero(p.monto, $('moneda').value)).join(' | ')
    : 'Sin pagos anotados.';
  $('borrarPagos').hidden = !pagos.length;
}
$('borrarPagos').onclick = () => {
  if (confirm('¿Borrar los pagos anotados de este aviso?')) { pagos = []; pintarPagos(); }
};

const fechaCorta = f => f.split('-').reverse().join('/');

// Revisiones que tocan hoy, atrasadas o en los próximos 7 días
function pintarRevisiones(avisos, clientes) {
  const limite = new Date(Date.parse(hoy()) + 7 * 86400000).toISOString().slice(0, 10);
  const lista = avisos.filter(a => a.revision && a.revision <= limite)
    .sort((a, b) => a.revision.localeCompare(b.revision));
  $('revisiones').replaceChildren(...lista.map(a => {
    const c = clientes.find(x => x.id === a.clienteId) || { nombre: 'Cliente desconocido' };
    const li = document.createElement('li');
    li.append(
      crear('strong', c.nombre),
      crear('p', fechaCorta(a.revision) + ': ' + a.descripcion),
      crear('button', 'Escribirle', () => {
        let tel = (c.telefono || '').replace(/\D/g, '');
        if (tel.length === 8) tel = '53' + tel;
        const texto = 'Hola, ' + c.nombre + '. Le escribo para revisar el trabajo: ' + a.descripcion + '. ¿Qué día le viene bien?';
        location.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto);
      }),
      crear('button', 'Ya está hecha', async () => {
        if (!confirm('¿Quitar este recordatorio?')) return;
        await guardar('avisos', { ...a, revision: '' });
        limpiarAviso();
        mostrarAvisos();
      }));
    return li;
  }));
  if (!lista.length) $('revisiones').append(crear('li', 'No hay revisiones para estos días.'));
}

function pintarResumen(avisos) {
  const mes = hoy().slice(0, 7);
  $('resumen').replaceChildren(...['USD', 'EUR'].map(moneda => {
    const de = avisos.filter(a => (a.moneda || 'USD') === moneda);
    const cobrado = de.flatMap(a => a.pagos || []).filter(p => p.fecha.startsWith(mes)).reduce((s, p) => s + p.monto, 0);
    const deben = de.filter(a => a.estado === 'Terminado' || a.estado === 'Cobrado').reduce((s, a) => s + falta(a), 0);
    return crear('li', 'Cobrado este mes: ' + dinero(cobrado, moneda) + '. Te deben: ' + dinero(deben, moneda));
  }));
}
const numero = v => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
const calcular = a => numero(a.manoObra) + (a.materiales || []).reduce((s, m) => s + m.cantidad * m.precio, 0);
const dinero = (n, moneda) => n.toFixed(2) + ' ' + (moneda || 'USD');

function pintarMateriales() {
  $('listaMat').replaceChildren(...materiales.map((m, i) => {
    const li = document.createElement('li');
    li.append(
      crear('p', m.cantidad + ' x ' + m.nombre + ' = ' + dinero(m.cantidad * m.precio, $('moneda').value)),
      crear('button', 'Quitar', () => { materiales.splice(i, 1); pintarMateriales(); }));
    li.lastChild.type = 'button';
    return li;
  }));
  $('total').textContent = 'Total: ' + dinero(calcular({ manoObra: $('manoObra').value, materiales }), $('moneda').value);
}

function agregarMaterial() {
  const nombre = $('matNombre').value.trim();
  if (!nombre) return;
  materiales.push({ nombre, cantidad: numero($('matCantidad').value) || 1, precio: numero($('matPrecio').value) });
  $('matNombre').value = $('matCantidad').value = $('matPrecio').value = '';
  pintarMateriales();
}
$('agregarMat').onclick = agregarMaterial;
$('manoObra').oninput = $('moneda').onchange = pintarMateriales;

function enviarWhatsApp(a, c) {
  let tel = (c.telefono || '').replace(/\D/g, '');
  if (tel.length === 8) tel = '53' + tel;
  const texto = ['FontaPro', 'Cliente: ' + c.nombre, 'Trabajo: ' + a.descripcion,
    'Fecha: ' + a.fecha.split('-').reverse().join('/'),
    'Mano de obra: ' + dinero(numero(a.manoObra), a.moneda),
    ...(a.materiales || []).map(m => m.cantidad + ' x ' + m.nombre + ': ' + dinero(m.cantidad * m.precio, a.moneda)),
    'TOTAL: ' + dinero(calcular(a), a.moneda),
    'Pagado: ' + dinero(pagado(a), a.moneda),
    'Falta: ' + dinero(falta(a), a.moneda),
    'Documento de trabajo. No sustituye a la factura legal.'].join('\n');
  location.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto);
}

const ORDEN = ['Pendiente', 'En curso', 'Terminado', 'Cobrado'];

async function mostrarAvisos() {
  const clientes = await leer('clientes');
  const elegido = $('avisoCliente').value;
  $('avisoCliente').replaceChildren(
    new Option(clientes.length ? 'Elige un cliente' : 'Primero crea un cliente', ''),
    ...clientes.sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => new Option(c.nombre, c.id)));
  $('avisoCliente').value = elegido;

  const avisos = (await leer('avisos')).sort((a, b) =>
    ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || a.fecha.localeCompare(b.fecha));
  pintarResumen(avisos);
  pintarRevisiones(avisos, clientes);

  $('listaAvisos').replaceChildren(...avisos.map(a => {
    const c = clientes.find(x => x.id === a.clienteId) || { nombre: 'Cliente desconocido' };
    const li = document.createElement('li');
    li.append(
      crear('strong', c.nombre),
      crear('p', a.descripcion),
      crear('p', a.fecha.split('-').reverse().join('/') + ' - ' + a.estado +
        (ORDEN.indexOf(a.estado) < 2 && a.fecha <= hoy() ? (a.fecha < hoy() ? ' - ATRASADO' : ' - HOY') : '')),
      crear('p', 'Total: ' + dinero(calcular(a), a.moneda)),
      crear('p', 'Pagado: ' + dinero(pagado(a), a.moneda) + '. Falta: ' + dinero(falta(a), a.moneda)),
      crear('p', a.fotos && Object.keys(a.fotos).length ? 'Fotos: ' + Object.keys(a.fotos).length + ' (toca Editar para verlas)' : ''),
      crear('p', a.garantia ? (a.garantia >= hoy() ? 'En garantía hasta ' : 'Garantía vencida el ') + fechaCorta(a.garantia) : ''),
      crear('button', 'Recibo', () => crearRecibo(a, c).catch(() => avisar('No se pudo crear el recibo.'))),
      crear('button', 'WhatsApp', () => enviarWhatsApp(a, c)),
      crear('button', 'Editar', () => {
        $('avisoId').value = a.id;
        $('avisoCliente').value = a.clienteId;
        $('descripcion').value = a.descripcion;
        $('fecha').value = a.fecha;
        $('estadoAviso').value = a.estado;
        $('moneda').value = a.moneda || 'USD';
        $('manoObra').value = a.manoObra || '';
        materiales = (a.materiales || []).map(m => ({ ...m }));
        pagos = [...(a.pagos || [])];
        fotos = { ...(a.fotos || {}) };
        ponerFirma(a.firma);
        $('garantia').value = a.garantia || '';
        $('revision').value = a.revision || '';
        pintarFotos();
        $('pago').value = '';
        pintarPagos();
        pintarMateriales();
        $('tituloAviso').textContent = 'Editar aviso';
        $('cancelarAviso').hidden = false;
        scrollTo(0, 0);
      }),
      crear('button', 'Borrar', async () => {
        if (!confirm('¿Borrar este aviso?')) return;
        await borrar('avisos', a.id);
        limpiarAviso();
        mostrarAvisos();
      }));
    return li;
  }));
  if (!avisos.length) $('listaAvisos').append(crear('li', 'Aún no hay avisos.'));
}

function limpiarAviso() {
  $('formAviso').reset();
  $('avisoId').value = '';
  $('fecha').value = hoy();
  $('tituloAviso').textContent = 'Nuevo aviso';
  $('cancelarAviso').hidden = true;
  materiales = [];
  pagos = [];
  fotos = {};
  limpiarFirma();
  pintarFotos();
  pintarMateriales();
  pintarPagos();
}

$('formAviso').onsubmit = async e => {
  e.preventDefault();
  const suelto = $('matNombre').value.trim();
  if (suelto && confirm('¿Añadir también el material "' + suelto + '"?')) agregarMaterial();
  const monto = numero($('pago').value);
  if (monto) { pagos.push({ fecha: hoy(), monto }); $('pago').value = ''; }
  let estado = $('estadoAviso').value;
  const nuevo = { manoObra: $('manoObra').value, materiales, pagos };
  if (estado === 'Terminado' && calcular(nuevo) > 0 && falta(nuevo) === 0) estado = 'Cobrado';
  try {
    await guardar('avisos', {
      id: $('avisoId').value || nuevoId(),
      clienteId: $('avisoCliente').value,
      descripcion: $('descripcion').value.trim(),
      fecha: $('fecha').value,
      estado,
      pagos,
      garantia: $('garantia').value,
      revision: $('revision').value,
      firma: tomarFirma(),
      fotos,
      moneda: $('moneda').value,
      manoObra: numero($('manoObra').value),
      materiales
    });
    limpiarAviso();
    mostrarAvisos();
  } catch (err) {
    avisar('No se pudo guardar el aviso.');
  }
};
$('cancelarAviso').onclick = limpiarAviso;

function ver(seccion) {
  $('avisos').hidden = seccion !== 'avisos';
  $('clientes').hidden = seccion !== 'clientes';
  $('verAvisos').classList.toggle('activo', seccion === 'avisos');
  $('verClientes').classList.toggle('activo', seccion === 'clientes');
}
$('verAvisos').onclick = () => ver('avisos');
$('verClientes').onclick = () => ver('clientes');

limpiarAviso();
mostrarAvisos();
