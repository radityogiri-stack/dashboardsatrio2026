/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - ATTACKLIST TUNAS BEKASI 2-WAY AUTO-SYNC ENGINE
 * ==============================================================================
 * Spreadsheet Source:
 *   https://docs.google.com/spreadsheets/d/1XH-Q68hgxa6HoujOvoarCnBAq_92vnamODBhpAr68qg/edit?gid=1525199412#gid=1525199412
 * Target Sheet: "New FU Bekasi" (gid=1525199412)
 *
 * Petunjuk Pemasangan (1 Kali Setup untuk Sinkronisasi Tulis-Balik 2-Arah):
 * 1. Buka Google Sheets Attacklist Tunas Bekasi di atas.
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus script bawaan, lalu copy-paste SELURUH isi file ini.
 * 4. Klik "Save" (Ctrl+S).
 * 5. Klik "Deploy" -> "New deployment" (pilih Type: "Web app"):
 *    - Description: "Attacklist Tunas Bekasi 2-Way Sync v1.0"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone" (Siapa saja)
 * 6. Klik "Deploy", berikan izin akses Spreadsheet saat diminta, lalu salin URL Web App (.../exec).
 * 7. Di Dashboard Web -> klik tombol "Google Sheets" (atau banner Attacklist) ->
 *    Paste URL ke kolom "Web App URL Attacklist Tunas Bekasi" -> Simpan!
 * ==============================================================================
 */

const ATTACKLIST_SPREADSHEET_ID = '1XH-Q68hgxa6HoujOvoarCnBAq_92vnamODBhpAr68qg';
const ATTACKLIST_GID = 1525199412;
const ATTACKLIST_SHEET_NAME = 'New FU Bekasi';

// Mapping kolom editable (1-based index di Spreadsheet)
const ATTACKLIST_EDITABLE_COLS = {
  Z:  26, // Connected (Checkbox)
  AA: 27, // Contacted (Checkbox)
  AB: 28, // Prospect (Checkbox)
  AC: 29, // SPK (Checkbox)
  AD: 30, // Remarks (Dropdown)
  AE: 31, // Status FU (Dropdown)
  AF: 32, // Reason Follow up (Teks bebas)
  AL: 38, // Type (Dropdown: Additional / Replacement)
  AM: 39  // Customer Migration (Dropdown: Upgrade / Downgrade / Straight Replacement)
};

function doGet(e) {
  return handleAttacklistRequest(e);
}

function doPost(e) {
  return handleAttacklistRequest(e);
}

function getAttacklistSpreadsheet() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active && active.getId() === ATTACKLIST_SPREADSHEET_ID) {
      return active;
    }
  } catch (err) {}
  return SpreadsheetApp.openById(ATTACKLIST_SPREADSHEET_ID);
}

function findAttacklistSheet(ss) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === ATTACKLIST_GID) return sheets[i];
  }
  const byExactName = ss.getSheetByName(ATTACKLIST_SHEET_NAME);
  if (byExactName) return byExactName;
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().toLowerCase().indexOf('new fu bekasi') !== -1) {
      return sheets[i];
    }
  }
  return sheets[0] || null;
}

function parseParamsAndBody(e) {
  const params = Object.assign({}, (e && e.parameter) ? e.parameter : {});
  if (e && e.postData && e.postData.contents) {
    try {
      const body = JSON.parse(e.postData.contents);
      if (body && typeof body === 'object') {
        Object.keys(body).forEach(k => {
          if (params[k] === undefined) params[k] = body[k];
        });
      }
    } catch (err) {}
  }
  return params;
}

function normalizePhoneDisplay(dispVal, rawVal) {
  let s = String(dispVal !== undefined && dispVal !== null ? dispVal : '').trim();
  if (!s && rawVal !== undefined && rawVal !== null) s = String(rawVal).trim();
  if (!s || s === '-') return '';
  // Tangani angka scientific/float bila muncul
  if (typeof rawVal === 'number' && !isNaN(rawVal)) {
    if (rawVal === 0) return '0';
    if (s.toUpperCase().indexOf('E') !== -1 || s.indexOf('.') !== -1) {
      s = Math.round(rawVal).toFixed(0);
    }
  }
  return s;
}

function normalizeBoolCell(val) {
  if (val === true || val === 'TRUE' || val === 'true' || val === 1 || val === '1') return true;
  if (val === false || val === 'FALSE' || val === 'false' || val === 0 || val === '0') return false;
  return false;
}

function extractAttacklistRowObj(sheet, rowNum, rawRow, dispPhone) {
  return {
    row: rowNum,
    c:  String(rawRow[2]  || '').trim(),
    e:  String(rawRow[4]  || '').trim(),
    f:  String(rawRow[5]  || '').trim(),
    g:  normalizePhoneDisplay(dispPhone, rawRow[6]),
    i:  String(rawRow[8]  || '').trim(),
    j:  String(rawRow[9]  || '-').trim(),
    k:  String(rawRow[10] || '-').trim(),
    l:  String(rawRow[11] || '-').trim(),
    m:  String(rawRow[12] || '-').trim(),
    n:  String(rawRow[13] || '-').trim(),
    q:  String(rawRow[16] || '').trim(),
    r:  String(rawRow[17] || '').trim(),
    s:  String(rawRow[18] || '').trim(),
    t:  String(rawRow[19] || '').trim(),
    z:  normalizeBoolCell(rawRow[25]),
    aa: normalizeBoolCell(rawRow[26]),
    ab: normalizeBoolCell(rawRow[27]),
    ac: normalizeBoolCell(rawRow[28]),
    ad: String(rawRow[29] || '').trim(),
    ae: String(rawRow[30] || '').trim(),
    af: String(rawRow[31] || '').trim(),
    aj: String(rawRow[35] || '-').trim(),
    ak: String(rawRow[36] || '-').trim(),
    al: String(rawRow[37] || '').trim(),
    am: String(rawRow[38] || '').trim(),
    an: String(rawRow[39] || '-').trim(),
    ao: String(rawRow[40] || '-').trim(),
    ap: String(rawRow[41] || '').trim(),
    aq: String(rawRow[42] || '').trim()
  };
}

function resolveTargetRow(sheet, requestedRow, expectedVin) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) return -1;
  const r = parseInt(requestedRow, 10);
  const vinNorm = String(expectedVin || '').trim().toUpperCase();

  if (!isNaN(r) && r >= 3 && r <= lastRow) {
    if (!vinNorm) return r;
    const cellVin = String(sheet.getRange(r, 3).getValue() || '').trim().toUpperCase();
    if (cellVin === vinNorm) return r;
  }

  // Fallback cari VIN di kolom C jika posisi baris berubah
  if (vinNorm) {
    const vins = sheet.getRange(3, 3, lastRow - 2, 1).getValues();
    for (let idx = 0; idx < vins.length; idx++) {
      if (String(vins[idx][0] || '').trim().toUpperCase() === vinNorm) {
        return 3 + idx;
      }
    }
  }
  return (!isNaN(r) && r >= 3 && r <= lastRow) ? r : -1;
}

function matchValidationValue(cell, colKey, rawVal) {
  if (colKey === 'Z' || colKey === 'AA' || colKey === 'AB' || colKey === 'AC') {
    if (rawVal === '' || rawVal === null || rawVal === undefined) return '';
    return (rawVal === true || String(rawVal).toLowerCase() === 'true' || String(rawVal) === '1');
  }
  const strVal = String(rawVal === null || rawVal === undefined ? '' : rawVal);
  if (strVal === '' || colKey === 'AF') return strVal;

  try {
    const dv = cell.getDataValidation();
    if (dv && dv.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
      const allowed = (dv.getCriteriaValues()[0] || []);
      const wantedNorm = strVal.trim().toLowerCase();
      for (let i = 0; i < allowed.length; i++) {
        if (String(allowed[i]).trim().toLowerCase() === wantedNorm) {
          return String(allowed[i]);
        }
      }
    }
  } catch (err) {}
  return strVal.trim();
}

function handleAttacklistRequest(e) {
  const params = parseParamsAndBody(e);
  const action = String(params.action || 'get_attacklist').trim();
  const callback = params.callback || null;

  try {
    const ss = getAttacklistSpreadsheet();
    const sheet = findAttacklistSheet(ss);
    if (!sheet) {
      return createAttacklistResponse({ status: 'error', message: 'Sheet "New FU Bekasi" tidak ditemukan!' }, callback);
    }

    if (action === 'ping') {
      return createAttacklistResponse({
        status: 'success',
        sheet: sheet.getName(),
        gid: sheet.getSheetId(),
        lastRow: sheet.getLastRow(),
        timestamp: new Date().toISOString()
      }, callback);
    }

    if (action === 'update_attacklist_cell' || action === 'update_attacklist_row') {
      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const targetRow = resolveTargetRow(sheet, params.row, params.vin);
        if (targetRow < 3) {
          return createAttacklistResponse({
            status: 'error',
            message: 'Baris / VIN tidak ditemukan di sheet New FU Bekasi!'
          }, callback);
        }

        const edits = [];
        if (params.edits) {
          const parsedEdits = typeof params.edits === 'string' ? JSON.parse(params.edits) : params.edits;
          if (Array.isArray(parsedEdits)) {
            parsedEdits.forEach(item => {
              if (item && item.col) edits.push({ col: String(item.col).toUpperCase().trim(), val: item.val });
            });
          }
        } else if (params.col) {
          edits.push({ col: String(params.col).toUpperCase().trim(), val: params.val });
        }

        if (edits.length === 0) {
          return createAttacklistResponse({ status: 'error', message: 'Parameter col / edits kosong.' }, callback);
        }

        const applied = [];
        edits.forEach(ed => {
          const colIdx = ATTACKLIST_EDITABLE_COLS[ed.col];
          if (!colIdx) return;
          const cell = sheet.getRange(targetRow, colIdx);
          const coerced = matchValidationValue(cell, ed.col, ed.val);
          cell.setValue(coerced);
          applied.push({ col: ed.col, colIdx: colIdx, value: coerced });
        });

        SpreadsheetApp.flush();
        const updatedRaw = sheet.getRange(targetRow, 1, 1, 43).getValues()[0];
        const dispPhone = sheet.getRange(targetRow, 7).getDisplayValue();
        const updatedRecord = extractAttacklistRowObj(sheet, targetRow, updatedRaw, dispPhone);

        return createAttacklistResponse({
          status: 'success',
          message: 'Perubahan Attacklist berhasil disimpan ke Google Sheets!',
          row: targetRow,
          applied: applied,
          record: updatedRecord,
          timestamp: new Date().toISOString()
        }, callback);
      } finally {
        lock.releaseLock();
      }
    }

    // Default: get_attacklist (atau sync_all)
    const lastRow = sheet.getLastRow();
    if (lastRow < 3) {
      return createAttacklistResponse({ status: 'success', count: 0, records: [], timestamp: new Date().toISOString() }, callback);
    }

    const numRows = lastRow - 2;
    const rawValues = sheet.getRange(3, 1, numRows, 43).getValues();
    const dispPhones = sheet.getRange(3, 7, numRows, 1).getDisplayValues();
    const records = [];

    for (let i = 0; i < rawValues.length; i++) {
      const r = rawValues[i];
      const vin = String(r[2] || '').trim();
      if (!vin) continue;
      records.push(extractAttacklistRowObj(sheet, 3 + i, r, dispPhones[i][0]));
    }

    return createAttacklistResponse({
      status: 'success',
      sheet: sheet.getName(),
      count: records.length,
      records: records,
      timestamp: new Date().toISOString()
    }, callback);
  } catch (err) {
    return createAttacklistResponse({
      status: 'error',
      message: err.toString(),
      timestamp: new Date().toISOString()
    }, callback);
  }
}

function createAttacklistResponse(data, callback) {
  const jsonStr = JSON.stringify(data);
  if (callback && typeof callback === 'string' && /^[a-zA-Z0-9_$.]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + jsonStr + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonStr)
    .setMimeType(ContentService.MimeType.JSON);
}
/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - ATTACKLIST TUNAS BEKASI 2-WAY AUTO-SYNC ENGINE
 * ==============================================================================
 * Spreadsheet Source:
 *   https://docs.google.com/spreadsheets/d/1XH-Q68hgxa6HoujOvoarCnBAq_92vnamODBhpAr68qg/edit?gid=1525199412#gid=1525199412
 * Target Sheet: "New FU Bekasi" (gid=1525199412)
 *
 * Petunjuk Pemasangan (1 Kali Setup untuk Sinkronisasi Tulis-Balik 2-Arah):
 * 1. Buka Google Sheets Attacklist Tunas Bekasi di atas.
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus script bawaan, lalu copy-paste SELURUH isi file ini.
 * 4. Klik "Save" (Ctrl+S).
 * 5. Klik "Deploy" -> "New deployment" (pilih Type: "Web app"):
 *    - Description: "Attacklist Tunas Bekasi 2-Way Sync v1.0"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone" (Siapa saja)
 * 6. Klik "Deploy", berikan izin akses Spreadsheet saat diminta, lalu salin URL Web App (.../exec).
 * 7. Di Dashboard Web -> klik tombol "Google Sheets" (atau banner Attacklist) ->
 *    Paste URL ke kolom "Web App URL Attacklist Tunas Bekasi" -> Simpan!
 * ==============================================================================
 */

const ATTACKLIST_SPREADSHEET_ID = '1XH-Q68hgxa6HoujOvoarCnBAq_92vnamODBhpAr68qg';
const ATTACKLIST_GID = 1525199412;
const ATTACKLIST_SHEET_NAME = 'New FU Bekasi';

// Mapping kolom editable (1-based index di Spreadsheet)
const ATTACKLIST_EDITABLE_COLS = {
  Z:  26, // Connected (Checkbox)
  AA: 27, // Contacted (Checkbox)
  AB: 28, // Prospect (Checkbox)
  AC: 29, // SPK (Checkbox)
  AD: 30, // Remarks (Dropdown)
  AE: 31, // Status FU (Dropdown)
  AF: 32, // Reason Follow up (Teks bebas)
  AL: 38, // Type (Dropdown: Additional / Replacement)
  AM: 39  // Customer Migration (Dropdown: Upgrade / Downgrade / Straight Replacement)
};

function doGet(e) {
  return handleAttacklistRequest(e);
}

function doPost(e) {
  return handleAttacklistRequest(e);
}

function getAttacklistSpreadsheet() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active && active.getId() === ATTACKLIST_SPREADSHEET_ID) {
      return active;
    }
  } catch (err) {}
  return SpreadsheetApp.openById(ATTACKLIST_SPREADSHEET_ID);
}

function findAttacklistSheet(ss) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === ATTACKLIST_GID) return sheets[i];
  }
  const byExactName = ss.getSheetByName(ATTACKLIST_SHEET_NAME);
  if (byExactName) return byExactName;
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().toLowerCase().indexOf('new fu bekasi') !== -1) {
      return sheets[i];
    }
  }
  return sheets[0] || null;
}

function parseParamsAndBody(e) {
  const params = Object.assign({}, (e && e.parameter) ? e.parameter : {});
  if (e && e.postData && e.postData.contents) {
    try {
      const body = JSON.parse(e.postData.contents);
      if (body && typeof body === 'object') {
        Object.keys(body).forEach(k => {
          if (params[k] === undefined) params[k] = body[k];
        });
      }
    } catch (err) {}
  }
  return params;
}

function normalizePhoneDisplay(dispVal, rawVal) {
  let s = String(dispVal !== undefined && dispVal !== null ? dispVal : '').trim();
  if (!s && rawVal !== undefined && rawVal !== null) s = String(rawVal).trim();
  if (!s || s === '-') return '';
  // Tangani angka scientific/float bila muncul
  if (typeof rawVal === 'number' && !isNaN(rawVal)) {
    if (rawVal === 0) return '0';
    if (s.toUpperCase().indexOf('E') !== -1 || s.indexOf('.') !== -1) {
      s = Math.round(rawVal).toFixed(0);
    }
  }
  return s;
}

function normalizeBoolCell(val) {
  if (val === true || val === 'TRUE' || val === 'true' || val === 1 || val === '1') return true;
  if (val === false || val === 'FALSE' || val === 'false' || val === 0 || val === '0') return false;
  return false;
}

function extractAttacklistRowObj(sheet, rowNum, rawRow, dispPhone) {
  return {
    row: rowNum,
    c:  String(rawRow[2]  || '').trim(),
    e:  String(rawRow[4]  || '').trim(),
    f:  String(rawRow[5]  || '').trim(),
    g:  normalizePhoneDisplay(dispPhone, rawRow[6]),
    i:  String(rawRow[8]  || '').trim(),
    j:  String(rawRow[9]  || '-').trim(),
    k:  String(rawRow[10] || '-').trim(),
    l:  String(rawRow[11] || '-').trim(),
    m:  String(rawRow[12] || '-').trim(),
    n:  String(rawRow[13] || '-').trim(),
    q:  String(rawRow[16] || '').trim(),
    r:  String(rawRow[17] || '').trim(),
    s:  String(rawRow[18] || '').trim(),
    t:  String(rawRow[19] || '').trim(),
    z:  normalizeBoolCell(rawRow[25]),
    aa: normalizeBoolCell(rawRow[26]),
    ab: normalizeBoolCell(rawRow[27]),
    ac: normalizeBoolCell(rawRow[28]),
    ad: String(rawRow[29] || '').trim(),
    ae: String(rawRow[30] || '').trim(),
    af: String(rawRow[31] || '').trim(),
    aj: String(rawRow[35] || '-').trim(),
    ak: String(rawRow[36] || '-').trim(),
    al: String(rawRow[37] || '').trim(),
    am: String(rawRow[38] || '').trim(),
    an: String(rawRow[39] || '-').trim(),
    ao: String(rawRow[40] || '-').trim(),
    ap: String(rawRow[41] || '').trim(),
    aq: String(rawRow[42] || '').trim()
  };
}

function resolveTargetRow(sheet, requestedRow, expectedVin) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 3) return -1;
  const r = parseInt(requestedRow, 10);
  const vinNorm = String(expectedVin || '').trim().toUpperCase();

  if (!isNaN(r) && r >= 3 && r <= lastRow) {
    if (!vinNorm) return r;
    const cellVin = String(sheet.getRange(r, 3).getValue() || '').trim().toUpperCase();
    if (cellVin === vinNorm) return r;
  }

  // Fallback cari VIN di kolom C jika posisi baris berubah
  if (vinNorm) {
    const vins = sheet.getRange(3, 3, lastRow - 2, 1).getValues();
    for (let idx = 0; idx < vins.length; idx++) {
      if (String(vins[idx][0] || '').trim().toUpperCase() === vinNorm) {
        return 3 + idx;
      }
    }
  }
  return (!isNaN(r) && r >= 3 && r <= lastRow) ? r : -1;
}

function matchValidationValue(cell, colKey, rawVal) {
  if (colKey === 'Z' || colKey === 'AA' || colKey === 'AB' || colKey === 'AC') {
    if (rawVal === '' || rawVal === null || rawVal === undefined) return '';
    return (rawVal === true || String(rawVal).toLowerCase() === 'true' || String(rawVal) === '1');
  }
  const strVal = String(rawVal === null || rawVal === undefined ? '' : rawVal);
  if (strVal === '' || colKey === 'AF') return strVal;

  try {
    const dv = cell.getDataValidation();
    if (dv && dv.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
      const allowed = (dv.getCriteriaValues()[0] || []);
      const wantedNorm = strVal.trim().toLowerCase();
      for (let i = 0; i < allowed.length; i++) {
        if (String(allowed[i]).trim().toLowerCase() === wantedNorm) {
          return String(allowed[i]);
        }
      }
    }
  } catch (err) {}
  return strVal.trim();
}

function handleAttacklistRequest(e) {
  const params = parseParamsAndBody(e);
  const action = String(params.action || 'get_attacklist').trim();
  const callback = params.callback || null;

  try {
    const ss = getAttacklistSpreadsheet();
    const sheet = findAttacklistSheet(ss);
    if (!sheet) {
      return createAttacklistResponse({ status: 'error', message: 'Sheet "New FU Bekasi" tidak ditemukan!' }, callback);
    }

    if (action === 'ping') {
      return createAttacklistResponse({
        status: 'success',
        sheet: sheet.getName(),
        gid: sheet.getSheetId(),
        lastRow: sheet.getLastRow(),
        timestamp: new Date().toISOString()
      }, callback);
    }

    if (action === 'update_attacklist_cell' || action === 'update_attacklist_row') {
      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const targetRow = resolveTargetRow(sheet, params.row, params.vin);
        if (targetRow < 3) {
          return createAttacklistResponse({
            status: 'error',
            message: 'Baris / VIN tidak ditemukan di sheet New FU Bekasi!'
          }, callback);
        }

        const edits = [];
        if (params.edits) {
          const parsedEdits = typeof params.edits === 'string' ? JSON.parse(params.edits) : params.edits;
          if (Array.isArray(parsedEdits)) {
            parsedEdits.forEach(item => {
              if (item && item.col) edits.push({ col: String(item.col).toUpperCase().trim(), val: item.val });
            });
          }
        } else if (params.col) {
          edits.push({ col: String(params.col).toUpperCase().trim(), val: params.val });
        }

        if (edits.length === 0) {
          return createAttacklistResponse({ status: 'error', message: 'Parameter col / edits kosong.' }, callback);
        }

        const applied = [];
        edits.forEach(ed => {
          const colIdx = ATTACKLIST_EDITABLE_COLS[ed.col];
          if (!colIdx) return;
          const cell = sheet.getRange(targetRow, colIdx);
          const coerced = matchValidationValue(cell, ed.col, ed.val);
          cell.setValue(coerced);
          applied.push({ col: ed.col, colIdx: colIdx, value: coerced });
        });

        SpreadsheetApp.flush();
        const updatedRaw = sheet.getRange(targetRow, 1, 1, 43).getValues()[0];
        const dispPhone = sheet.getRange(targetRow, 7).getDisplayValue();
        const updatedRecord = extractAttacklistRowObj(sheet, targetRow, updatedRaw, dispPhone);

        return createAttacklistResponse({
          status: 'success',
          message: 'Perubahan Attacklist berhasil disimpan ke Google Sheets!',
          row: targetRow,
          applied: applied,
          record: updatedRecord,
          timestamp: new Date().toISOString()
        }, callback);
      } finally {
        lock.releaseLock();
      }
    }

    // Default: get_attacklist (atau sync_all)
    const lastRow = sheet.getLastRow();
    if (lastRow < 3) {
      return createAttacklistResponse({ status: 'success', count: 0, records: [], timestamp: new Date().toISOString() }, callback);
    }

    const numRows = lastRow - 2;
    const rawValues = sheet.getRange(3, 1, numRows, 43).getValues();
    const dispPhones = sheet.getRange(3, 7, numRows, 1).getDisplayValues();
    const records = [];

    for (let i = 0; i < rawValues.length; i++) {
      const r = rawValues[i];
      const vin = String(r[2] || '').trim();
      if (!vin) continue;
      records.push(extractAttacklistRowObj(sheet, 3 + i, r, dispPhones[i][0]));
    }

    return createAttacklistResponse({
      status: 'success',
      sheet: sheet.getName(),
      count: records.length,
      records: records,
      timestamp: new Date().toISOString()
    }, callback);
  } catch (err) {
    return createAttacklistResponse({
      status: 'error',
      message: err.toString(),
      timestamp: new Date().toISOString()
    }, callback);
  }
}

function createAttacklistResponse(data, callback) {
  const jsonStr = JSON.stringify(data);
  if (callback && typeof callback === 'string' && /^[a-zA-Z0-9_$.]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + jsonStr + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonStr)
    .setMimeType(ContentService.MimeType.JSON);
}
