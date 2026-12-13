// Lista de precios, guardada en este teléfono
function leerPrecios() {
  try { return JSON.parse(localStorage.getItem('fontapro-precios')) || []; }
  catch (e) { return []; }
}
function escribirPrecios(lista) {
  try { localStorage.setItem('fontapro-precios', JSON.stringify(lista)); pintarPrecios(); }
  catch (e) { avisar('No se pudo guardar la lista de precios.'); }
}

const preciosDeMoneda = () => leerPrecios()
  .filter(p => p.moneda === $('moneda').value)
  .sort((a, b) => a.nombre.localeCompare(b.nombre));

function pintarPrecios() {
  const lista = preciosDeMoneda();
  $('elegirPrecio').replaceChildren(
    new Option(lista.length ? t("Elige un material") : t("Tu lista está vacía"), ''),
    ...lista.map(p => new Option(p.nombre + ' - ' + dinero(p.precio, p.moneda), p.nombre)));
}

$('elegirPrecio').onchange = () => {
  const p = preciosDeMoneda().find(x => x.nombre === $('elegirPrecio').value);
  if (!p) return;
  $('matNombre').value = p.nombre;
  $('matPrecio').value = p.precio;
  $('matCantidad').value = 1;
};

$('guardarPrecio').onclick = () => {
  const nombre = $('matNombre').value.trim();
  const precio = numero($('matPrecio').value);
  const moneda = $('moneda').value;
  if (!nombre || !precio) return avisar('Escribe el material y su precio.');
  const resto = leerPrecios().filter(p => !(p.moneda === moneda && p.nombre.toLowerCase() === nombre.toLowerCase()));
  escribirPrecios([...resto, { nombre, precio, moneda }]);
  avisar(nombre + ' guardado en tu lista.');
};

$('quitarPrecio').onclick = () => {
  const nombre = $('elegirPrecio').value;
  if (!nombre) return avisar('Primero elige un material de la lista.');
  if (!confirm('¿Quitar "' + nombre + '" de tu lista?')) return;
  escribirPrecios(leerPrecios().filter(p => !(p.moneda === $('moneda').value && p.nombre === nombre)));
};

$('moneda').addEventListener('change', pintarPrecios);
pintarPrecios();
