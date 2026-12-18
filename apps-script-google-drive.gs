// Cotizador Starviajando: guarda las cotizaciones en esta Hoja de Google.
// 1) Cambia CLAVE por una palabra secreta tuya (la misma que pondrás en el cotizador).
// 2) Implementar > Nueva implementación > Aplicación web
//    Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
// 3) Copia la URL que termina en /exec y pégala en el cotizador.

const CLAVE = 'cambia-esta-clave';
const HOJA = 'Cotizaciones';
const COLS = ['id', 'actualizado', 'folio', 'cliente', 'destino', 'borrado', 'datos'];

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function salida_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  if ((e.parameter.clave || '') !== CLAVE) return salida_({ ok: false, error: 'clave' });
  const filas = hoja_().getDataRange().getValues().slice(1);
  const items = filas.filter(f => f[0]).map(f => ({
    id: String(f[0]), upd: Number(f[1]) || 0, borrado: f[5] === true || f[5] === 'TRUE',
    datos: f[6] ? JSON.parse(f[6]) : null
  }));
  return salida_({ ok: true, items: items });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if ((body.clave || '') !== CLAVE) return salida_({ ok: false, error: 'clave' });
    const sh = hoja_();
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0]));
    (body.items || []).forEach(it => {
      const d = it.datos || {};
      const q = d.Q || {}, m = d.meta || {};
      const fila = [it.id, it.upd || Date.now(), m.folio || '', q.cliente || '', q.destino || '', !!it.borrado, JSON.stringify(d)];
      const i = ids.indexOf(String(it.id));
      if (i > 0) {
        const actual = Number(sh.getRange(i + 1, 2).getValue()) || 0;
        if ((it.upd || 0) >= actual) sh.getRange(i + 1, 1, 1, COLS.length).setValues([fila]);
      } else {
        sh.appendRow(fila);
        ids.push(String(it.id));
      }
    });
    return salida_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
