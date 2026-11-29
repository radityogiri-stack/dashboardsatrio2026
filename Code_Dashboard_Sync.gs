/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - TUNAS TOYOTA DASHBOARD AUTO-SYNC ENGINE (TWO-WAY SYNC)
 * ==============================================================================
 * Petunjuk Pemasangan:
 * 1. Buka Google Sheets Anda:
 *    https://docs.google.com/spreadsheets/d/18xqd8Y0P6USeSdvWehKKEFa6UExCrTAvW12RaRVZTuc/
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus seluruh kode lama yang ada di editor, lalu paste seluruh script ini.
 * 4. Klik tombol "Save" (ikon disket / Ctrl+S).
 * 5. Klik tombol "Deploy" (di pojok kanan atas) -> "New deployment" 
 *    (atau "Manage deployments" -> Edit -> Version: "New version").
 * 6. Pilih type: "Web app".
 *    - Description: "Tunas Toyota Dashboard Two-Way Sync API v2.0"
 *    - Execute as: "Me" (email Anda)
 *    - Who has access: "Anyone" (Siapa saja, agar web dashboard bisa membaca & menulis data)
 * 7. Klik "Deploy", lalu salin Web App URL (contoh: https://script.google.com/macros/s/.../exec).
 * 8. Buka Web Dashboard (https://dashboardsatrio2026.vercel.app/) -> klik ikon Pengaturan di kanan atas 
 *    -> Paste URL ke kolom "Google Apps Script Web App URL" -> Simpan!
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
    const action = params.action || 'ping';
    const callback = params.callback || null;

    const encSheet = findEncompareSheet(ss);

    // 1. Action: UPDATE ENCOMPARE (KOMUNIKASI 2-ARAH DARI WEB KE GOOGLE SPREADSHEET)
    if (action === 'update_encompare') {
      if (encSheet) {
        // Tulis parameter ke koordinat sel yang tepat di sheet eNCOmpare:
        // C3: Estimated Usage (Tahun: 1, 2, 3, 4, 5)
        if (params.usage !== undefined && params.usage !== '') {
          encSheet.getRange('C3').setValue(Number(params.usage));
        }
        // C4: Mileage Estimation (KM/Hari: 20, 30, ... 60, ...)
        if (params.mileage !== undefined && params.mileage !== '') {
          encSheet.getRange('C4').setValue(Number(params.mileage));
        }
        // C7: Model Toyota (HEV)
        if (params.toyota) {
          encSheet.getRange('C7').setValue(String(params.toyota).trim());
        }
        // D7: Model Non Toyota (BEV)
        if (params.non_toyota) {
          encSheet.getRange('D7').setValue(String(params.non_toyota).trim());
        }

        // Paksa Google Sheets segera mengkalkulasi ulang seluruh formula (E3, E4, C8:D21, B23)
        SpreadsheetApp.flush();

        // Baca hasil perhitungan aktual dari sheet yang sudah dievaluasi
        const liveCalc = extractEncompareData(encSheet);

        return createJsonResponse({
          status: 'success',
          message: 'Parameter eNCOmpare berhasil disinkronkan ke Spreadsheet dan dievaluasi!',
          updated: {
            usage: params.usage,
            mileage: params.mileage,
            toyota: params.toyota,
            non_toyota: params.non_toyota
          },
          data: liveCalc,
          timestamp: new Date().toISOString()
        }, callback);
      } else {
        return createJsonResponse({
          status: 'error',
          message: 'Sheet eNCOmpare (gid 2049550297) tidak ditemukan di Spreadsheet!'
        }, callback);
      }
    }

    // 2. Action: GET ENCOMPARE (Ambil Data Live eNCOmpare dari Spreadsheet)
    if (action === 'get_encompare') {
      if (encSheet) {
        const liveCalc = extractEncompareData(encSheet);
        return createJsonResponse({
          status: 'success',
          message: 'Data eNCOmpare live berhasil diambil',
          data: liveCalc,
          timestamp: new Date().toISOString()
        }, callback);
      } else {
        return createJsonResponse({
          status: 'error',
          message: 'Sheet eNCOmpare tidak ditemukan'
        }, callback);
      }
    }

    // 3. Action: PING & DEFAULT (Cek Status Koneksi + Sertakan State eNCOmpare Saat Ini)
    const sheetsList = ss.getSheets().map(s => ({
      name: s.getName(),
      gid: s.getSheetId(),
      rows: s.getLastRow(),
      cols: s.getLastColumn()
    }));

    let currentEncompare = null;
    if (encSheet) {
      try {
        currentEncompare = extractEncompareData(encSheet);
      } catch (err) {}
    }

    return createJsonResponse({
      status: 'success',
      message: 'Tunas Toyota Sync Engine Active (Two-Way Ready)',
      spreadsheetName: ss.getName(),
      sheets: sheetsList,
      encompare: currentEncompare,
      timestamp: new Date().toISOString()
    }, callback);

  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.toString()
    }, (e && e.parameter) ? e.parameter.callback : null);
  }
}

/**
 * Ekstraksi lengkap seluruh nilai sel eNCOmpare dari Spreadsheet
 */
function extractEncompareData(sheet) {
  const getNum = (r, c) => {
    const v = sheet.getRange(r, c).getValue();
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const clean = v.trim().replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  const getStr = (r, c) => {
    const v = sheet.getRange(r, c).getValue();
    return v !== null && v !== undefined ? String(v).trim() : '';
  };

  return {
    usageYear: getNum(3, 3) || 3,             // C3: Estimated Usage (Tahun)
    mileageDay: getNum(4, 3) || 60,           // C4: Mileage Estimation (Km/Hari)
    daysCount: getNum(3, 5) || 1095,          // E3: Hari (Days)
    totalKm: getNum(4, 5) || 65700,           // E4: Total KM
    toyotaModel: getStr(7, 3),                // C7: Nama Model Toyota HEV
    nonToyotaModel: getStr(7, 4),             // D7: Nama Model Non Toyota BEV
    powerSourceToyota: getStr(8, 3),          // C8: Power Source Toyota
    powerSourceNonToyota: getStr(8, 4),       // D8: Power Source Non Toyota
    otrToyota: getNum(9, 3),                  // C9: OTR Toyota
    otrNonToyota: getNum(9, 4),               // D9: OTR Non Toyota
    maintToyota: getNum(10, 3),               // C10: Maintenance Toyota
    maintNonToyota: getNum(10, 4),             // D10: Maintenance Non Toyota
    taxToyota: getNum(11, 3),                 // C11: Tax Toyota
    taxNonToyota: getNum(11, 4),              // D11: Tax Non Toyota
    taxToyotaYr: getNum(11, 6),               // F11: Tax/Tahun Toyota
    taxNonToyotaYr: getNum(11, 7),            // G11: Tax/Tahun Non Toyota
    fuelToyota: getNum(12, 3),                // C12: Bensin Toyota
    fuelNonToyota: getNum(12, 4),             // D12: Charging Non Toyota
    gasolineCost: getNum(12, 5) || 12300,     // E12: Biaya Bensin per Liter
    fuelCons: getNum(12, 6) || 22,            // F12: Konsumsi Bensin (km/l)
    chargingCost: getNum(12, 7) || 140000,    // G12: Biaya Sekali Charging
    rangeKm: getNum(12, 8) || 480,            // H12: Jarak Tempuh Sekali Charge (km)
    leasingToyota: getNum(13, 3),             // C13: Leasing Rates Toyota
    leasingNonToyota: getNum(13, 4),          // D13: Leasing Rates Non Toyota
    dpToyota: getNum(13, 5),                  // E13: DP Toyota
    dpNonToyota: getNum(13, 7),               // G13: DP Non Toyota
    ownRiskToyota: getNum(14, 3) || 3000000,  // C14: Own Risk Toyota
    ownRiskNonToyota: getNum(14, 4) || 3000000,// D14: Own Risk Non Toyota
    coeToyota: getNum(15, 3),                 // C15: COE Toyota
    coeNonToyota: getNum(15, 4),              // D15: COE Non Toyota
    leasingRate: getNum(15, 6) || 0.12,       // F15: Bunga Leasing
    rvToyota: getNum(16, 3),                  // C16: Resale Value Toyota
    rvNonToyota: getNum(16, 4),               // D16: Resale Value Non Toyota
    deprecToyota: getNum(17, 3),              // C17: % Depresiasi Toyota
    deprecNonToyota: getNum(17, 4),           // D17: % Depresiasi Non Toyota
    ncoToyota: getNum(18, 3),                 // C18: NCO Toyota
    ncoNonToyota: getNum(18, 4),              // D18: NCO Non Toyota
    ncoYrToyota: getNum(19, 3),               // C19: NCO/Year Toyota
    ncoYrNonToyota: getNum(19, 4),            // D19: NCO/Year Non Toyota
    ncoMoToyota: getNum(20, 3),               // C20: NCO/Month Toyota
    ncoMoNonToyota: getNum(20, 4),            // D20: NCO/Month Non Toyota
    ncoDayToyota: getNum(21, 3),              // C21: NCO/Day Toyota
    ncoDayNonToyota: getNum(21, 4),           // D21: NCO/Day Non Toyota
    insightText: getStr(23, 2)                // B23: AI Insight & Rekomendasi
  };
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
 * Output respon JSON / JSONP ramah CORS untuk browser
 */
function createJsonResponse(data, callback) {
  const jsonStr = JSON.stringify(data);
  if (callback && typeof callback === 'string' && /^[a-zA-Z0-9_$.]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + jsonStr + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonStr)
    .setMimeType(ContentService.MimeType.JSON);
}
