// Prueba de 30 días y activación por código
const PAGO = { precio: '3 USD / USDT al mes, 30 al año', usdt: 'TSDavfRZ87hKiRyTt8htByCMM3NiJ2vDmt', qvapay: 'https://qvapay.com/payme/emiliog0r5584', whatsapp: '5358546953' };
const CLAVE = BigInt('0xc2e9502be5b92c1c1393f77323f8344dec070f0e396bc978fd5b911bfb7d77c4879d9b1cd9da9b2f642dc527b83adabf6a13c1962d780a3b630c51adb448f9449052ff952fddfc3f4f6bc1132c5cf389ccc2eee840c054565e22d6050dab39affd69ebcafc4536be387d801f19f09554a5d464f39e6ccd91d2bf79e1c9e73f639bb429385f120c66ebe80e1be733782d557b1863b981dc7d5ce0ffb4750135aec6c2ba3b736482d3dd75c3ad69097a35a0b77d617b09c8523d16d78e8bd165b1');
function sha256(t) {
  const b = [...new TextEncoder().encode(t)], bits = b.length * 8;
  b.push(128); while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(Math.floor(bits / 2 ** (8 * i)) % 256);
  const K = [], H = [], r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let n = 2; K.length < 64; n++) {
    let primo = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) primo = false;
    if (!primo) continue;
    if (H.length < 8) H.push((Math.sqrt(n) % 1 * 2 ** 32) | 0);
    K.push((Math.cbrt(n) % 1 * 2 ** 32) | 0);
  }
  for (let o = 0; o < b.length; o += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o+4*i] << 24 | b[o+4*i+1] << 16 | b[o+4*i+2] << 8 | b[o+4*i+3]) :
      (w[i-16] + (r(w[i-15],7) ^ r(w[i-15],18) ^ w[i-15] >>> 3) + w[i-7] + (r(w[i-2],17) ^ r(w[i-2],19) ^ w[i-2] >>> 10)) | 0;
    let [a,bb,c,d,e,f,g,h] = H;
    for (let i = 0; i < 64; i++) {
      const x = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + (e & f ^ ~e & g) + K[i] + w[i]) | 0;
      const y = ((r(a,2) ^ r(a,13) ^ r(a,22)) + (a & bb ^ a & c ^ bb & c)) | 0;
      [h,g,f,e,d,c,bb,a] = [g,f,e,(d + x) | 0,c,bb,a,(x + y) | 0];
    }
    [a,bb,c,d,e,f,g,h].forEach((v, i) => H[i] = (H[i] + v) | 0);
  }
  return BigInt('0x' + H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join(''));
}
function potencia(base, exp, mod) {
  let r = 1n; base %= mod;
  while (exp > 0n) { if (exp & 1n) r = r * base % mod; base = base * base % mod; exp >>= 1n; }
  return r;
}

function codigoValido(codigo, equipo) {
  const [fecha, firma] = codigo.replace(/\s/g, '').split('.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^[0-9a-f]+$/.test(firma || '')) return '';
  return potencia(BigInt('0x' + firma), 65537n, CLAVE) === sha256(equipo + '|' + fecha) ? fecha : '';
}
const diaDe = ms => new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function estadoLicencia() {
  const leerL = k => ajuste('fontapro-lic-' + k);
  const ponerL = (k, v) => { try { localStorage.setItem('fontapro-lic-' + k, v); } catch (e) {} };
  let equipo = leerL('equipo');
  if (!equipo) { equipo = Math.random().toString(36).slice(2, 10).toUpperCase(); ponerL('equipo', equipo); }
  if (!leerL('inicio')) ponerL('inicio', diaDe(Date.now()));
  // Atrasar el reloj no alarga el plazo
  const hoyL = [diaDe(Date.now()), leerL('visto')].sort().pop();
  ponerL('visto', hoyL);
  const prueba = diaDe(Date.parse(leerL('inicio')) + 30 * 86400000);
  const pagadoHasta = codigoValido(leerL('codigo'), equipo);
  const vence = pagadoHasta > prueba ? pagadoHasta : prueba;
  return { equipo, vence, activa: hoyL <= vence, pagada: !!pagadoHasta, dias: Math.round((Date.parse(vence) - Date.parse(hoyL)) / 86400000) };
}

function pintarLicencia() {
  const l = estadoLicencia();
  const fecha = l.vence.split('-').reverse().join('/');
  $('licEstado').textContent = l.activa
    ? (l.pagada ? (tri('Suscripción activa hasta ', 'Subscription active until ', "Abonnement actif jusqu’au ", "Assinatura ativa até ", "Subscrição ativa até ", "Abbonamento attivo fino al ")) : (tri('Prueba gratis hasta ', 'Free trial until ', "Essai gratuit jusqu’au ", "Teste grátis até ", undefined, "Prova gratuita fino al "))) + fecha
    : (tri('Tu plazo venció el ' + fecha + '. Puedes ver y exportar tus datos; para crear nuevos, renueva.', 'Expired on ' + fecha + '. You can view and export your data; renew to create new records.', 'Expiré le ' + fecha + '. Vous pouvez consulter et exporter vos données ; renouvelez pour en créer de nouvelles.', 'Seu prazo venceu em ' + fecha + '. Você pode ver e exportar seus dados; para criar novos, renove.', 'O seu prazo expirou em ' + fecha + '. Pode ver e exportar os seus dados; para criar novos, renove.', 'Scaduto il ' + fecha + '. Puoi vedere ed esportare i tuoi dati; per crearne di nuovi, rinnova.'));
  $('licAviso').hidden = l.dias > 5;
  $('licAviso').textContent = $('licEstado').textContent;
  $('licPago').textContent = [(tri('Precio: ', 'Price: ', "Prix : ", "Preço: ", undefined, "Prezzo: ")) + tri(PAGO.precio, '3 USD / USDT per month, 30 per year', '3 USD / USDT par mois, 30 par an', '3 USD / USDT por mês, 30 por ano', undefined, '3 USD / USDT al mese, 30 all’anno'), PAGO.usdt && 'USDT (TRC20): ' + PAGO.usdt,
    PAGO.qvapay && 'QvaPay: ' + PAGO.qvapay, (tri('Tu código de equipo: ', 'Your device code: ', "Code de votre appareil : ", "Código do seu aparelho: ", "Código do seu equipamento: ", "Codice del tuo dispositivo: ")) + l.equipo].filter(Boolean).join('\n');
}

$('licEnviar').onclick = () => {
  const l = estadoLicencia();
  const texto = (tri('Quiero renovar FontaPro. Código: ', 'I want to renew FontaPro. Code: ', "Je veux renouveler FontaPro. Code : ", "Quero renovar o FontaPro. Código: ", undefined, "Voglio rinnovare FontaPro. Codice: ")) + l.equipo + (tri('. Vence: ', '. Expires: ', ". Expire le : ", ". Vence em: ", ". Expira em: ", ". Scade il: ")) + l.vence;
  if (PAGO.whatsapp) location.href = 'https://wa.me/' + PAGO.whatsapp + '?text=' + encodeURIComponent(texto);
  else if (navigator.share) navigator.share({ text: texto }).catch(() => {});
  else prompt('', texto);
};
$('licActivar').onclick = () => {
  const codigo = $('licCodigo').value.replace(/\s/g, '');
  if (!codigoValido(codigo, estadoLicencia().equipo)) return alert(tri('Código no válido.', 'Invalid code.', "Code non valide.", "Código inválido.", undefined, "Codice non valido."));
  try { localStorage.setItem('fontapro-lic-codigo', codigo); } catch (e) {}
  $('licCodigo').value = '';
  pintarLicencia();
  alert(tri('¡Activado!', 'Activated!', "Activé !", "Ativado!", undefined, "Attivato!"));
};
// Sin plazo solo se bloquea crear clientes y avisos nuevos
document.addEventListener('submit', e => {
  const id = { formulario: 'id', formAviso: 'avisoId' }[e.target.id];
  if (!id || $(id).value || estadoLicencia().activa) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  alert($('licEstado').textContent);
}, true);
pintarLicencia();

// El enlace rellena el pago; quien paga lo revisa y confirma en su cartera
const enlaceTrust = () => 'https://link.trustwallet.com/send?asset=c195_tTR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t&address=' + PAGO.usdt + '&amount=' + $('licPlan').value;
$('pagarTrust').onclick = () => { location.href = enlaceTrust(); };
$('pagarQva').onclick = () => { location.href = PAGO.qvapay; };
