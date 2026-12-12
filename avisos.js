const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let materiales = [];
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

  $('listaAvisos').replaceChildren(...avisos.map(a => {
    const c = clientes.find(x => x.id === a.clienteId) || { nombre: 'Cliente desconocido' };
    const li = document.createElement('li');
    li.append(
      crear('strong', c.nombre),
      crear('p', a.descripcion),
      crear('p', a.fecha.split('-').reverse().join('/') + ' - ' + a.estado),
      crear('p', 'Total: ' + dinero(calcular(a), a.moneda)),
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
  pintarMateriales();
}

$('formAviso').onsubmit = async e => {
  e.preventDefault();
  agregarMaterial();
  try {
    await guardar('avisos', {
      id: $('avisoId').value || nuevoId(),
      clienteId: $('avisoCliente').value,
      descripcion: $('descripcion').value.trim(),
      fecha: $('fecha').value,
      estado: $('estadoAviso').value,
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
