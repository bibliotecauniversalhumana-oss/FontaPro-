// Firma del cliente y recibo en imagen
const lienzoFirma = $('firma');
const lapiz = lienzoFirma.getContext('2d');
let dibujando = false;
let hayFirma = false;
let firmaNueva = false;

function punto(e) {
  const r = lienzoFirma.getBoundingClientRect();
  return [(e.clientX - r.left) * lienzoFirma.width / r.width, (e.clientY - r.top) * lienzoFirma.height / r.height];
}
lienzoFirma.onpointerdown = e => {
  dibujando = true;
  lienzoFirma.setPointerCapture(e.pointerId);
  lapiz.lineWidth = 3;
  lapiz.lineCap = 'round';
  lapiz.beginPath();
  lapiz.moveTo(...punto(e));
};
lienzoFirma.onpointermove = e => {
  if (!dibujando) return;
  lapiz.lineTo(...punto(e));
  lapiz.stroke();
  hayFirma = true;
  firmaNueva = true;
};
lienzoFirma.onpointerup = lienzoFirma.onpointercancel = () => { dibujando = false; };

function limpiarFirma() {
  lapiz.clearRect(0, 0, lienzoFirma.width, lienzoFirma.height);
  hayFirma = false;
  firmaNueva = false;
}
function ponerFirma(datos) {
  limpiarFirma();
  if (!datos) return;
  const img = new Image();
  img.onload = () => lapiz.drawImage(img, 0, 0);
  img.src = datos;
  hayFirma = true;
}
const tomarFirma = () => hayFirma ? lienzoFirma.toDataURL('image/png') : '';
$('borrarFirma').onclick = limpiarFirma;

function pedirMisDatos() {
  let actual = '';
  try { actual = localStorage.getItem('fontapro-yo') || ''; } catch (e) {}
  const datos = prompt('Tu nombre y teléfono (salen en el recibo):', actual);
  if (datos === null) return actual;
  try { localStorage.setItem('fontapro-yo', datos.trim()); } catch (e) {}
  return datos.trim();
}
$('misDatos').onclick = pedirMisDatos;

async function crearRecibo(a, c) {
  let yo = '';
  try { yo = localStorage.getItem('fontapro-yo') || ''; } catch (e) {}
  if (!yo) yo = pedirMisDatos();

  const lineas = [yo, ...(ajuste('fontapro-registro') ? [t('Número fiscal: ') + ajuste('fontapro-registro')] : []),
    ...(a.recibo ? [t('Recibo n.º ') + a.recibo] : []), t("Fecha: ") + a.fecha.split('-').reverse().join('/'), t("Cliente: ") + c.nombre,
    t("Trabajo: ") + a.descripcion, '', t("Mano de obra: ") + dinero(numero(a.manoObra), a.moneda),
    ...(a.materiales || []).map(m => m.cantidad + ' x ' + m.nombre + ': ' + dinero(m.cantidad * m.precio, a.moneda)),
    '', ...textoImpuestos(a), t("TOTAL: ") + dinero(calcular(a), a.moneda), ...(sinDeuda(a) ? [] : [t("Pagado: ") + dinero(pagado(a), a.moneda), t("Falta: ") + dinero(falta(a), a.moneda)]),
    ...(ajuste('fontapro-enlace') && !sinDeuda(a) && falta(a) > 0 ? [t('Pagar: ') + ajuste('fontapro-enlace')] : []),
    ...(a.garantia ? [t("Garantía hasta: ") + a.garantia.split('-').reverse().join('/')] : [])];

  const lienzo = document.createElement('canvas');
  const g = lienzo.getContext('2d');
  g.font = '30px sans-serif';
  // Parte las líneas largas para que no se corten
  const filas = [];
  lineas.forEach(linea => {
    let fila = '';
    linea.split(' ').forEach(p => {
      if (fila && g.measureText(fila + ' ' + p).width > 660) { filas.push(fila); fila = p; }
      else fila = fila ? fila + ' ' + p : p;
    });
    filas.push(fila);
  });

  lienzo.width = 720;
  lienzo.height = 160 + filas.length * 44 + (a.firma ? 320 : 0) + 80;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, lienzo.width, lienzo.height);
  g.fillStyle = '#12494f';
  g.fillRect(0, 0, 720, 100);
  g.fillStyle = '#fff';
  g.font = 'bold 40px sans-serif';
  g.fillText(t(a.estado === 'Presupuesto' ? 'Presupuesto' : 'Recibo de trabajo'), 30, 64);
  if (ajuste('fontapro-logo')) {
    try {
      const logo = new Image();
      logo.src = ajuste('fontapro-logo');
      await logo.decode();
      const k = Math.min(80 / logo.height, 160 / logo.width);
      g.fillStyle = '#fff';
      g.fillRect(710 - logo.width * k - 10, 6, logo.width * k + 10, 88);
      g.drawImage(logo, 705 - logo.width * k, 10, logo.width * k, logo.height * k);
      g.fillStyle = '#142322';
    } catch (e) {}
  }
  g.fillStyle = '#142322';
  g.font = '30px sans-serif';
  let y = 160;
  filas.forEach(f => { g.fillText(f, 30, y); y += 44; });
  if (a.firma) {
    const img = new Image();
    img.src = a.firma;
    await img.decode();
    g.fillText(t("Firma del cliente:"), 30, y + 10);
    g.drawImage(img, 60, y + 30, 600, 250);
    y += 320;
  }
  g.font = '22px sans-serif';
  g.fillText(t("Documento de trabajo. No sustituye a la factura legal."), 30, y + 30);

  const blob = await new Promise(ok => lienzo.toBlob(ok, 'image/png'));
  const archivo = new File([blob], 'recibo-' + a.fecha + '.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = archivo.name;
  enlace.click();
  avisar('Recibo guardado en Descargas.');
}
