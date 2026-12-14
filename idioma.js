const EN = {"Activar": "Activate", "Código de activación": "Activation code", "Pedir activación": "Request activation", "Suscripción": "Subscription", "Avisos": "Jobs", "Clientes": "Clients", "Nuevo aviso": "New job", "Editar aviso": "Edit job", "Cliente": "Client", "Qué hay que hacer": "What needs doing", "Fecha": "Date", "Estado": "Status", "Pendiente": "Pending", "En curso": "In progress", "Terminado": "Finished", "Cobrado": "Paid", "Moneda": "Currency", "Mano de obra": "Labour", "Materiales": "Materials", "Mi lista de precios": "My price list", "Quitar de mi lista": "Remove from my list", "Material": "Material", "Cantidad": "Quantity", "Precio de cada uno": "Unit price", "Añadir material": "Add material", "Guardar en mi lista": "Save to my list", "Pagos": "Payments", "Borrar pagos anotados": "Delete recorded payments", "Pago recibido ahora": "Payment received now", "Fotos": "Photos", "Foto de antes": "Before photo", "Foto de después": "After photo", "Garantía y revisión": "Warranty and check-up", "Garantía hasta": "Warranty until", "Recordar revisión el": "Remind me to check on", "Firma del cliente": "Client signature", "Borrar firma": "Clear signature", "Guardar aviso": "Save job", "Cancelar edición": "Cancel editing", "Revisiones por hacer": "Check-ups due", "Resumen de dinero": "Money summary", "Nuevo cliente": "New client", "Editar cliente": "Edit client", "Nombre": "Name", "Teléfono": "Phone", "Dirección": "Address", "Guardar cliente": "Save client", "Buscar por nombre o teléfono": "Search by name or phone", "Copia de seguridad": "Backup", "Mis datos para el recibo": "My details for receipts", "Exportar copia": "Export backup", "Importar copia": "Import backup", "Ajustes": "Settings", "Idioma": "Language", "Prefijo de país para WhatsApp (ej. 34, 44, 1)": "Country code for WhatsApp (e.g. 34, 44, 1)", "Lista sin conexión": "Ready offline", "Solo con conexión": "Online only", "Sin resultados.": "No results.", "Aún no hay clientes. Guarda el primero arriba.": "No clients yet. Save the first one above.", "Aún no hay avisos.": "No jobs yet.", "Llamar": "Call", "Editar": "Edit", "Borrar": "Delete", "Quitar": "Remove", "Quitar foto": "Remove photo", "Antes": "Before", "Después": "After", "Recibo": "Receipt", "Recibo de trabajo": "Work receipt", "Consultar IA": "Ask AI", "Escribirle": "Message", "Ya está hecha": "Done", "Elige un cliente": "Choose a client", "Primero crea un cliente": "Create a client first", "Cliente desconocido": "Unknown client", "Sin pagos anotados.": "No payments recorded.", "Tu lista está vacía": "Your list is empty", "Elige un material": "Choose a material", "No hay revisiones para estos días.": "No check-ups due soon.", "Total: ": "Total: ", "Pagado: ": "Paid: ", ". Falta: ": ". Due: ", "Falta: ": "Due: ", "TOTAL: ": "TOTAL: ", "Cliente: ": "Client: ", "Trabajo: ": "Job: ", "Fecha: ": "Date: ", "Mano de obra: ": "Labour: ", "Garantía hasta: ": "Warranty until: ", "Firma del cliente:": "Client signature:", "En garantía hasta ": "Under warranty until ", "Garantía vencida el ": "Warranty expired on ", " - ATRASADO": " - OVERDUE", " - HOY": " - TODAY", "Cobrado este mes: ": "Received this month: ", ". Te deben: ": ". Owed to you: ", "Fotos: ": "Photos: ", " (toca Editar para verlas)": " (tap Edit to see them)", "Documento de trabajo. No sustituye a la factura legal.": "Work document. It is not a legal invoice.", "¿Borrar este aviso?": "Delete this job?", "¿Borrar a ": "Delete ", "Este cliente tiene avisos. Bórralos primero.": "This client has jobs. Delete them first.", "Añadir impuestos": "Add taxes", "El cliente acepta recibir recordatorios": "Client agrees to receive reminders", "Número fiscal (GST/HST, QST o IVA)": "Tax number (GST/HST, QST or VAT)", "Impuesto 1: nombre": "Tax 1: name", "Impuesto 1: %": "Tax 1: %", "Impuesto 2: nombre": "Tax 2: name", "Impuesto 2: %": "Tax 2: %", "Subtotal: ": "Subtotal: ", "Recibo n.º ": "Receipt no. ", "Número fiscal: ": "Tax number: ", "Si no desea más recordatorios, responda NO.": "Reply NO to stop receiving reminders.", "Sin permiso para recordatorios.": "No permission for reminders.", "Volver sin guardar": "Back without saving", "Hace más de una semana que no exportas tu copia. Toca \"Exportar copia\" al final de la pantalla.": "You have not exported a backup for over a week. Tap \"Export backup\" at the bottom.", "¿Anotar como pagado lo que falta?": "Record the remaining amount as paid?", "El total cambió: se borró la firma. Pide al cliente que firme de nuevo.": "The total changed, so the signature was removed. Ask the client to sign again."};
function ajuste(clave) { try { return localStorage.getItem(clave) || ''; } catch (e) { return ''; } }
const IDIOMA = ajuste('fontapro-idioma') || (navigator.language.startsWith('es') ? 'es' : 'en');
const t = s => IDIOMA === 'en' && EN[s] !== undefined ? EN[s] : s;

// Número para WhatsApp: con + se respeta, si no se añade el prefijo elegido
function internacional(numero) {
  const n = (numero || '').trim();
  const cifras = n.replace(/\D/g, '');
  if (n.startsWith('+')) return cifras;
  if (n.startsWith('00')) return cifras.slice(2);
  const prefijo = ajuste('fontapro-prefijo').replace(/\D/g, '');
  return prefijo ? prefijo + cifras.replace(/^0/, '') : cifras;
}

function consultarIA(trabajo) {
  const texto = (IDIOMA === 'en' ? 'I am a plumber. For this job, list likely causes, checks and materials to bring: ' : 'Soy fontanero. Para este trabajo, dime causas probables, comprobaciones y materiales que llevar: ') + trabajo;
  if (navigator.share) return navigator.share({ text: texto }).catch(() => {});
  prompt(IDIOMA === 'en' ? 'Copy this question into your AI app:' : 'Copia esta pregunta en tu app de IA:', texto);
}

// Traduce los textos fijos antes de cargar los datos
document.documentElement.lang = IDIOMA;
const paseo = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (paseo.nextNode()) {
  const nodo = paseo.currentNode, texto = nodo.textContent.trim();
  if (!texto) continue;
  if (nodo.parentElement.tagName === 'OPTION' && !nodo.parentElement.hasAttribute('value')) nodo.parentElement.value = texto;
  nodo.textContent = nodo.textContent.replace(texto, t(texto));
}
document.querySelectorAll('[placeholder]').forEach(e => e.placeholder = t(e.placeholder));
document.getElementById('idioma').value = IDIOMA;
const CAMPOS = ['prefijo', 'registro', 'imp1n', 'imp1p', 'imp2n', 'imp2p'];
CAMPOS.forEach(id => document.getElementById(id).value = ajuste('fontapro-' + id));
['idioma', ...CAMPOS].forEach(id => document.getElementById(id).onchange = e => {
  try { localStorage.setItem('fontapro-' + id, e.target.value); } catch (err) {}
  if (id === 'idioma') location.reload();
  else if (typeof pintarMateriales === 'function') pintarMateriales();
});
