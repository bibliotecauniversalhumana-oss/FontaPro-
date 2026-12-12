const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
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
      crear('button', 'Editar', () => {
        $('avisoId').value = a.id;
        $('avisoCliente').value = a.clienteId;
        $('descripcion').value = a.descripcion;
        $('fecha').value = a.fecha;
        $('estadoAviso').value = a.estado;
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
}

$('formAviso').onsubmit = async e => {
  e.preventDefault();
  try {
    await guardar('avisos', {
      id: $('avisoId').value || nuevoId(),
      clienteId: $('avisoCliente').value,
      descripcion: $('descripcion').value.trim(),
      fecha: $('fecha').value,
      estado: $('estadoAviso').value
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
