/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - TUNAS TOYOTA DASHBOARD AUTO-SYNC ENGINE (TWO-WAY SYNC)
 * ==============================================================================
 * Petunjuk Pemasangan:
 * 1. Buka Google Sheets Anda (https://docs.google.com/spreadsheets/d/18xqd8Y0P6USeSdvWehKKEFa6UExCrTAvW12RaRVZTuc/)
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus seluruh kode lama yang ada di editor, lalu paste seluruh script ini.
 * 4. Klik tombol "Save" (ikon disket / Ctrl+S).
 * 5. Klik tombol "Deploy" (di pojok kanan atas) -> "New deployment" (atau "Manage deployments" -> Edit -> New version).
 * 6. Pilih type: "Web app".
 *    - Description: "Tunas Toyota Dashboard API v2 (Two-Way Sync)"
 *    - Execute as: "Me" (email Anda)
 *    - Who has access: "Anyone" (Siapa saja, agar web dashboard bisa membaca & menulis data)
 * 7. Klik "Deploy", lalu salin Web App URL (contoh: https://script.google.com/macros/s/.../exec).
 * 8. Buka Web Dashboard (https://dashboardsatrio2026.vercel.app/) -> klik ikon Pengaturan di kanan atas -> Paste URL ke kolom "Google Apps Script Web App URL" -> Simpan!
 * ==============================================================================
 */

function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'getData';

    // 1. Ping Check
    if (action === 'ping') {
      return createJsonResponse({
        status: 'success',
        message: 'Tunas Toyota Sync Engine Active (Two-Way Ready)',
        timestamp: new Date().toISOString()
      });
    }

    // 2. Action: update_encompare (KOMUNIKASI 2-ARAH DARI WEB KE SPREADSHEET)
    if (action === 'update_encompare') {
      const encSheet = findEncompareSheet(ss);
      if (encSheet) {
        if (params.usage !== undefined && params.usage !== '') {
          encSheet.getRange('C2').setValue(Number(params.usage));
        }
        if (params.mileage !== undefined && params.mileage !== '') {
          encSheet.getRange('C3').setValue(Number(params.mileage));
        }
        if (params.toyota) {
          encSheet.getRange('C4').setValue(String(params.toyota));
        }
        if (params.non_toyota) {
          encSheet.getRange('D4').setValue(String(params.non_toyota));
        }
        
        // Paksa Google Sheets segera mengkalkulasi ulang seluruh rumus (E2, E3, COE, NCO, dll)
        SpreadsheetApp.flush();

        return createJsonResponse({
          status: 'success',
          message: 'Parameter eNCOmpare berhasil disinkronkan ke Spreadsheet!',
          updated: {
            usage: params.usage,
            mileage: params.mileage,
            toyota: params.toyota,
            non_toyota: params.non_toyota
          },
          timestamp: new Date().toISOString()
        });
      } else {
        return createJsonResponse({
          status: 'error',
          message: 'Sheet eNCOmpare (gid 2049550297) tidak ditemukan di Spreadsheet!'
        });
      }
    }

    // 3. Action: getData (BACA SELURUH DATA DARI SPREADSHEET KE WEB)
    const payload = {
      status: 'success',
      timestamp: new Date().toISOString(),
      sheetsFound: [],
      data: {}
    };

    const allSheets = ss.getSheets();
    allSheets.forEach(sheet => {
      const name = sheet.getName();
      const sheetId = sheet.getSheetId();
      payload.sheetsFound.push({ name: name, gid: sheetId });

      const nLower = name.toLowerCase().trim();

      // Sheet RS AFI / Sheet1
      if (nLower.includes('rs afi') || nLower === 'sheet1') {
        payload.data.rs_afi = parseTableSheet(sheet);
      }

      // Sheet Dashboard KPI / SATRIO
      if (nLower.includes('satrio') || nLower.includes('dashboard achievement') || (nLower.includes('kpi') && !nLower.includes('encompare'))) {
        payload.data.dashboard_kpi = parseKpiSheet(sheet);
      }

      // Sheet Trade In / Prospect Monitoring
      if (nLower.includes('prospect') || nLower.includes('trade in')) {
        payload.data.trade_in = parseTableSheet(sheet);
      }

      // Sheet AR (Bulan-bulan atau tab AR)
      if (nLower.includes('ar') || ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'].includes(nLower)) {
        if (!payload.data.ar) payload.data.ar = [];
        const arRows = parseTableSheet(sheet);
        arRows.forEach(r => { r._sheetMonth = name; });
        payload.data.ar = payload.data.ar.concat(arRows);
      }

      // Sheet eNCOmpare (berdasarkan GID 2049550297 atau nama sheet)
      if (sheetId === 2049550297 || nLower.includes('encompare') || nLower.includes('nco')) {
        payload.data.encompare = parseKpiSheet(sheet);
      }
    });

    return createJsonResponse(payload);

  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.toString(),
      stack: err.stack
    });
  }
}

/**
 * Helper mencari sheet eNCOmpare berdasarkan GID 2049550297 atau nama
 */
function findEncompareSheet(ss) {
  let sheet = ss.getSheetByName('eNCOmpare') || ss.getSheetByName('encompare') || ss.getSheetByName('ENCOMPARE');
  if (!sheet) {
    const sheets = ss.getSheets();
    for (let i = 0; i < sheets.length; i++) {
      if (sheets[i].getSheetId() === 2049550297 || sheets[i].getName().toLowerCase().includes('encompare') || sheets[i].getName().toLowerCase().includes('nco')) {
        return sheets[i];
      }
    }
  }
  return sheet;
}

/**
 * Helper mengubah range tabular menjadi array of objects JSON
 */
function parseTableSheet(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(data.length, 5); i++) {
    const rowStr = data[i].join(' ').toLowerCase();
    if (rowStr.includes('spk') || rowStr.includes('model') || rowStr.includes('sales') || rowStr.includes('invoice') || rowStr.includes('merek')) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = data[headerRowIdx];
  const results = [];

  for (let i = headerRowIdx + 1; i < data.length; i++) {
    const row = data[i];
    const item = {};
    let hasVal = false;
    for (let j = 0; j < headers.length; j++) {
      const key = String(headers[j]).trim();
      if (key) {
        let val = row[j];
        if (val instanceof Date) {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
        item[key] = val;
        if (val !== '' && val !== null) hasVal = true;
      }
    }
    if (hasVal) {
      results.push(item);
    }
  }

  return results;
}

/**
 * Helper membaca tabel KPI / eNCOmpare (matrix raw row x col)
 */
function parseKpiSheet(sheet) {
  const data = sheet.getDataRange().getValues();
  return {
    rawGrid: data
  };
}

/**
 * Output respon JSON yang ramah CORS untuk browser
 */
function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
