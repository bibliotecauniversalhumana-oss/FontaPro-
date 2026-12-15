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
  $('vistaFotos').replaceChildren(...[['antes', t("Antes")], ['despues', t("Después")]]
    .filter(([k]) => fotos[k])
    .map(([k, titulo]) => {
      const caja = document.createElement('figure');
      caja.style.margin = '0 0 12px';
      const img = document.createElement('img');
      img.src = fotos[k];
      img.alt = 'Foto de ' + titulo.toLowerCase();
      img.style.width = '100%';
      const quitar = crear('button', t("Quitar foto"), () => { delete fotos[k]; pintarFotos(); });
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
    : t("Sin pagos anotados.");
  $('borrarPagos').hidden = !pagos.length;
  $('moneda').disabled = pagos.length > 0;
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
    const c = clientes.find(x => x.id === a.clienteId) || { nombre: t("Cliente desconocido") };
    const li = document.createElement('li');
    li.append(
      crear('strong', c.nombre),
      crear('p', fechaCorta(a.revision) + ': ' + a.descripcion),
      crear('button', t("Escribirle"), () => {
        if (!a.acepta) return avisar(t('Sin permiso para recordatorios.'));
        const tel = internacional(c.telefono);
        const texto = 'Hola, ' + c.nombre + '. Le escribo para revisar el trabajo: ' + a.descripcion + '. ¿Qué día le viene bien?';
        location.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto + ' ' + t('Si no desea más recordatorios, responda NO.'));
      }),
      crear('button', t("Ya está hecha"), async () => {
        if (!confirm('¿Quitar este recordatorio?')) return;
        await guardar('avisos', { ...a, revision: '' });
        limpiarAviso();
        mostrarAvisos();
      }));
    return li;
  }));
  if (!lista.length) $('revisiones').append(crear('li', t("No hay revisiones para estos días.")));
}

// Trabajos aprobados y sin terminar de los próximos 7 días
function pintarSemana(avisos, clientes) {
  const dias = [0, 1, 2, 3, 4, 5, 6].map(n => new Date(Date.parse(hoy()) + n * 86400000).toISOString().slice(0, 10));
  const nombre = (f, largo) => new Date(f + 'T12:00:00').toLocaleDateString(IDIOMA, largo ? { weekday: 'long', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' });
  const ocupados = dias.map(f => [f, avisos.filter(a => a.fecha === f && (a.estado === 'Pendiente' || a.estado === 'En curso'))]).filter(([, l]) => l.length);
  const libres = dias.filter(f => !ocupados.some(([o]) => o === f));
  $('semana').replaceChildren(...ocupados.map(([f, lista]) => {
    const li = document.createElement('li');
    li.append(crear('strong', nombre(f, true)));
    lista.forEach(a => li.append(crear('p', (clientes.find(c => c.id === a.clienteId) || { nombre: '?' }).nombre + ': ' + a.descripcion)));
    return li;
  }), ...(libres.length ? [crear('li', t('Libre') + ': ' + libres.map(f => nombre(f, false)).join(', '))] : []));
}

function pintarResumen(avisos) {
  const mes = hoy().slice(0, 7);
  $('resumen').replaceChildren(...['USD', 'EUR', 'CAD', 'BRL'].map(moneda => {
    const de = avisos.filter(a => (a.moneda || 'USD') === moneda);
    const cobrado = de.flatMap(a => a.pagos || []).filter(p => p.fecha.startsWith(mes)).reduce((s, p) => s + p.monto, 0);
    const deben = de.filter(a => a.estado === 'Terminado' || a.estado === 'Cobrado').reduce((s, a) => s + falta(a), 0);
    return crear('li', t("Cobrado este mes: ") + dinero(cobrado, moneda) + t(". Te deben: ") + dinero(deben, moneda));
  }));
}
const numero = v => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
const redondear = n => Math.round(n * 100) / 100;
const subtotal = a => redondear(numero(a.manoObra) + (a.materiales || []).reduce((s, m) => s + m.cantidad * m.precio, 0));
const lineasImpuesto = a => (a.impuestos || []).map(i => ({ ...i, monto: redondear(subtotal(a) * i.pct / 100) }));
const calcular = a => redondear(subtotal(a) + lineasImpuesto(a).reduce((s, i) => s + i.monto, 0));
const textoImpuestos = a => (a.impuestos || []).length ? [t('Subtotal: ') + dinero(subtotal(a), a.moneda),
  ...lineasImpuesto(a).map(i => i.nombre + ' ' + i.pct + '%: ' + dinero(i.monto, a.moneda))] : [];
let impuestosAviso = null;
function impuestosActuales() {
  if (!$('conImpuestos').checked) return [];
  if (impuestosAviso && impuestosAviso.length) return impuestosAviso;
  return [1, 2].map(n => ({ nombre: ajuste('fontapro-imp' + n + 'n') || 'Tax ' + n, pct: numero(ajuste('fontapro-imp' + n + 'p')) }))
    .filter(i => i.pct);
}
const dinero = (n, moneda) => n.toFixed(2) + ' ' + (moneda || 'USD');

function pintarMateriales() {
  $('listaMat').replaceChildren(...materiales.map((m, i) => {
    const li = document.createElement('li');
    li.append(
      crear('p', m.cantidad + ' x ' + m.nombre + ' = ' + dinero(m.cantidad * m.precio, $('moneda').value)),
      crear('button', t("Quitar"), () => { materiales.splice(i, 1); pintarMateriales(); }));
    li.lastChild.type = 'button';
    return li;
  }));
  $('total').textContent = t("Total: ") + dinero(calcular({ manoObra: $('manoObra').value, materiales, impuestos: impuestosActuales() }), $('moneda').value);
}

function agregarMaterial() {
  const nombre = $('matNombre').value.trim();
  if (!nombre) return;
  materiales.push({ nombre, cantidad: numero($('matCantidad').value) || 1, precio: numero($('matPrecio').value) });
  $('matNombre').value = $('matCantidad').value = $('matPrecio').value = '';
  pintarMateriales();
}
$('agregarMat').onclick = agregarMaterial;
$('conImpuestos').onchange = () => pintarMateriales();
$('manoObra').oninput = $('moneda').onchange = pintarMateriales;

function enviarWhatsApp(a, c) {
  const tel = internacional(c.telefono);
  const texto = ['FontaPro', ...(a.estado === 'Presupuesto' ? [t('Presupuesto')] : []), t("Cliente: ") + c.nombre, t("Trabajo: ") + a.descripcion,
    t("Fecha: ") + a.fecha.split('-').reverse().join('/'),
    t("Mano de obra: ") + dinero(numero(a.manoObra), a.moneda),
    ...(a.materiales || []).map(m => m.cantidad + ' x ' + m.nombre + ': ' + dinero(m.cantidad * m.precio, a.moneda)),
    ...textoImpuestos(a),
    t("TOTAL: ") + dinero(calcular(a), a.moneda),
    ...(sinDeuda(a) ? [] : [t("Pagado: ") + dinero(pagado(a), a.moneda),
    t("Falta: ") + dinero(falta(a), a.moneda)]),
    ...(ajuste('fontapro-enlace') && !sinDeuda(a) && falta(a) > 0 ? [t('Pagar: ') + ajuste('fontapro-enlace')] : []),
    t("Documento de trabajo. No sustituye a la factura legal.")].join('\n');
  location.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto);
}

function cobrar(a, c) {
  const texto = [t('Recordatorio de pago'), t('Cliente: ') + c.nombre, t('Trabajo: ') + a.descripcion, t('Falta: ') + dinero(falta(a), a.moneda),
    ...(ajuste('fontapro-enlace') ? [t('Pagar: ') + ajuste('fontapro-enlace')] : [])].join('\n');
  location.href = 'https://wa.me/' + internacional(c.telefono) + '?text=' + encodeURIComponent(texto);
}

const ORDEN = ['Presupuesto', 'Pendiente', 'En curso', 'Terminado', 'Cobrado'];
const sinDeuda = a => a.estado === 'Presupuesto' && !(a.pagos || []).length;

async function mostrarAvisos() {
  const clientes = await leer('clientes');
  const elegido = $('avisoCliente').value;
  $('avisoCliente').replaceChildren(
    new Option(clientes.length ? t("Elige un cliente") : t("Primero crea un cliente"), ''),
    ...clientes.sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => new Option(c.nombre, c.id)));
  $('avisoCliente').value = elegido;

  const avisos = (await leer('avisos')).sort((a, b) =>
    ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || a.fecha.localeCompare(b.fecha));
  pintarResumen(avisos);
  pintarRevisiones(avisos, clientes);
  pintarSemana(avisos, clientes);
  $('guia').hidden = avisos.length > 0 || ajuste('fontapro-guia') === '1';

  $('listaAvisos').replaceChildren(...avisos.map(a => {
    const c = clientes.find(x => x.id === a.clienteId) || { nombre: t("Cliente desconocido") };
    const li = document.createElement('li');
    li.append(
      crear('strong', c.nombre),
      crear('p', a.descripcion),
      crear('p', a.fecha.split('-').reverse().join('/') + ' - ' + t(a.estado) +
        (['Pendiente', 'En curso'].includes(a.estado) && a.fecha <= hoy() ? (a.fecha < hoy() ? t(" - ATRASADO") : t(" - HOY")) : '')),
      crear('p', t("Total: ") + dinero(calcular(a), a.moneda)),
      crear('p', sinDeuda(a) ? '' : t("Pagado: ") + dinero(pagado(a), a.moneda) + t(". Falta: ") + dinero(falta(a), a.moneda)),
      ...(a.estado === 'Presupuesto' ? [crear('button', t('Aprobado'), async () => {
        if (!confirm(t('¿El cliente aprobó el presupuesto?'))) return;
        await guardar('avisos', { ...a, estado: 'Pendiente' });
        limpiarAviso();
        mostrarAvisos();
      })] : []),
      crear('p', a.fotos && Object.keys(a.fotos).length ? t("Fotos: ") + Object.keys(a.fotos).length + t(" (toca Editar para verlas)") : ''),
      crear('p', a.garantia ? (a.garantia >= hoy() ? t("En garantía hasta ") : t("Garantía vencida el ")) + fechaCorta(a.garantia) : ''),
      crear('button', t("Recibo"), () => crearRecibo(a, c).catch(() => avisar('No se pudo crear el recibo.'))),
      crear('button', t("Consultar IA"), () => consultarIA(a.descripcion)),
      crear('button', 'WhatsApp', () => enviarWhatsApp(a, c)),
      ...(a.estado === 'Terminado' && falta(a) > 0 ? [crear('button', t('Cobrar'), () => cobrar(a, c))] : []),
      crear('button', t('Repetir'), () => {
        limpiarAviso();
        $('avisoCliente').value = a.clienteId;
        $('descripcion').value = a.descripcion;
        $('moneda').value = a.moneda || 'USD';
        $('manoObra').value = a.manoObra || '';
        materiales = (a.materiales || []).map(m => ({ ...m }));
        impuestosAviso = a.impuestos || [];
        $('conImpuestos').checked = impuestosAviso.length > 0;
        pintarMateriales();
        abrirForm(true);
      }),
      crear('button', t("Editar"), () => {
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
        $('acepta').checked = !!a.acepta;
        impuestosAviso = a.impuestos || [];
        $('conImpuestos').checked = impuestosAviso.length > 0;
        pintarMateriales();
        $('garantia').value = a.garantia || '';
        $('revision').value = a.revision || '';
        pintarFotos();
        $('pago').value = '';
        pintarPagos();
        pintarMateriales();
        $('tituloAviso').textContent = t("Editar aviso");
        abrirForm(true);
        scrollTo(0, 0);
      }),
      crear('button', t("Borrar"), async () => {
        if (!confirm(t("¿Borrar este aviso?"))) return;
        await borrar('avisos', a.id);
        limpiarAviso();
        mostrarAvisos();
      }));
    return li;
  }));
  if (!avisos.length) $('listaAvisos').append(crear('li', t("Aún no hay avisos.")));
}

function abrirForm(abierto) {
  $('formAviso').hidden = !abierto;
  $('panel').hidden = $('abrirAviso').hidden = $('ajustesPanel').hidden = abierto;
  scrollTo(0, 0);
}
$('abrirAviso').onclick = () => { limpiarAviso(); abrirForm(true); };

function limpiarAviso() {
  $('formAviso').reset();
  $('avisoId').value = '';
  $('fecha').value = hoy();
  $('tituloAviso').textContent = t("Nuevo aviso");
  abrirForm(false);
  materiales = [];
  impuestosAviso = null;
  pagos = [];
  fotos = {};
  limpiarFirma();
  pintarFotos();
  pintarMateriales();
  pintarPagos();
}

let guardando = false;
$('formAviso').onsubmit = async e => {
  e.preventDefault();
  if (guardando) return;
  guardando = true;
  try { await guardarAviso(); } finally { guardando = false; }
};
async function guardarAviso() {
  const suelto = $('matNombre').value.trim();
  if (suelto && confirm('¿Añadir también el material "' + suelto + '"?')) agregarMaterial();
  const monto = numero($('pago').value);
  if (monto) { pagos.push({ fecha: hoy(), monto }); $('pago').value = ''; }
  let estado = $('estadoAviso').value;
  const impuestos = impuestosActuales();
  const nuevo = { manoObra: $('manoObra').value, materiales, pagos, impuestos };
  const todos = await leer('avisos');
  const previo = todos.find(a => a.id === $('avisoId').value);
  const recibo = previo && previo.recibo || Math.max(0, ...todos.map(a => a.recibo || 0)) + 1;
  if (estado === 'Terminado' && calcular(nuevo) > 0 && falta(nuevo) === 0) estado = 'Cobrado';
  if (estado === 'Cobrado' && falta(nuevo) > 0) {
    if (confirm(t('¿Anotar como pagado lo que falta?') + ' ' + dinero(falta(nuevo), $('moneda').value))) pagos.push({ fecha: hoy(), monto: falta(nuevo) });
    else estado = 'Terminado';
  }
  if (previo && previo.firma && !firmaNueva && (calcular(previo) !== calcular(nuevo) || (previo.moneda || 'USD') !== $('moneda').value)) {
    limpiarFirma();
    avisar(t('El total cambió: se borró la firma. Pide al cliente que firme de nuevo.'));
  }
  try {
    await guardar('avisos', {
      id: $('avisoId').value || nuevoId(),
      clienteId: $('avisoCliente').value,
      descripcion: $('descripcion').value.trim(),
      fecha: $('fecha').value,
      estado,
      pagos,
      impuestos,
      recibo,
      acepta: $('acepta').checked,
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
    avisar(t('No se pudo guardar el aviso.'));
  }
}
$('cancelarAviso').onclick = $('volverArriba').onclick = limpiarAviso;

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

$('guiaOk').onclick = () => { try { localStorage.setItem('fontapro-guia', '1'); } catch (e) {} $('guia').hidden = true; };
