/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - TUNAS TOYOTA DASHBOARD AUTO-SYNC ENGINE (MULTI-SHEET TWO-WAY)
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
 *    - Description: "Tunas Toyota Multi-Sheet Real-time Sync Engine v3.0"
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

function onEdit(e) {
  // Clear cache whenever any sheet is edited so the next sync request gets fresh live data immediately
  try {
    const cache = CacheService.getScriptCache();
    cache.remove('polreg_summary_cache');
    cache.remove('kpi_cache');
    cache.remove('rs_cache');
  } catch (err) {}
}

function handleRequest(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'sync_all';
    const callback = params.callback || null;

    const encSheet = findSheet(ss, ['eNCOmpare', 'encompare', 'ENCOMPARE']);
    const polregSheet = findSheet(ss, ['Polreg', 'polreg', 'POLREG']);

    // 1. Action: UPDATE ENCOMPARE (KOMUNIKASI 2-ARAH DARI WEB KE GOOGLE SPREADSHEET)
    if (action === 'update_encompare') {
      if (encSheet) {
        if (params.usage !== undefined && params.usage !== '') {
          encSheet.getRange('C3').setValue(Number(params.usage));
        }
        if (params.mileage !== undefined && params.mileage !== '') {
          encSheet.getRange('C4').setValue(Number(params.mileage));
        }
        if (params.toyota) {
          encSheet.getRange('C7').setValue(String(params.toyota).trim());
        }
        if (params.non_toyota) {
          encSheet.getRange('D7').setValue(String(params.non_toyota).trim());
        }

        // Paksa Google Sheets segera mengkalkulasi ulang formula
        SpreadsheetApp.flush();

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
          message: 'Sheet eNCOmpare tidak ditemukan di Spreadsheet!'
        }, callback);
      }
    }

    // 2. Action: GET ENCOMPARE
    if (action === 'get_encompare') {
      if (encSheet) {
        const liveCalc = extractEncompareData(encSheet);
        return createJsonResponse({
          status: 'success',
          data: liveCalc,
          timestamp: new Date().toISOString()
        }, callback);
      }
    }

    // 3. Action: GET POLREG SUMMARY (Market Share & Polreg 2026 Live Aggregator)
    if (action === 'get_polreg') {
      const polregSummary = extractPolregSummary(ss, polregSheet, params.refresh === '1');
      return createJsonResponse({
        status: 'success',
        polreg: polregSummary,
        timestamp: new Date().toISOString()
      }, callback);
    }

    // 4. Action: SYNC ALL (Default / Ping - Returns live data for ALL sheets)
    const sheetsList = ss.getSheets().map(s => ({
      name: s.getName(),
      gid: s.getSheetId(),
      rows: s.getLastRow(),
      cols: s.getLastColumn()
    }));

    let currentEncompare = null;
    if (encSheet) {
      try { currentEncompare = extractEncompareData(encSheet); } catch (err) {}
    }

    let livePolreg = null;
    if (polregSheet) {
      try { livePolreg = extractPolregSummary(ss, polregSheet, params.refresh === '1'); } catch (err) {}
    }

    let liveKpi = null;
    const kpiSheet = findSheet(ss, ['Dashboard Achievement', 'dashboard achievement', 'KPI']);
    if (kpiSheet) {
      try { liveKpi = extractKpiData(kpiSheet); } catch (err) {}
    }

    let liveNps = null;
    const npsSheet = findSheet(ss, ['Data NPS', 'data nps', 'NPS']);
    if (npsSheet) {
      try { liveNps = extractNpsData(npsSheet); } catch (err) {}
    }

    let liveRs = null;
    const rsSheet = findSheet(ss, ['RS Bekasi', 'rs bekasi', 'RS']);
    if (rsSheet) {
      try { liveRs = extractRsAfiData(rsSheet); } catch (err) {}
    }

    let liveTradeIn = null;
    const tradeSheet = findSheet(ss, ['Trade In', 'trade in', 'TRADE IN']);
    if (tradeSheet) {
      try { liveTradeIn = extractTradeInData(tradeSheet); } catch (err) {}
    }

    return createJsonResponse({
      status: 'success',
      message: 'Tunas Toyota Multi-Sheet Sync Engine Active',
      spreadsheetName: ss.getName(),
      sheets: sheetsList,
      encompare: currentEncompare,
      polreg: livePolreg,
      kpi: liveKpi,
      nps: liveNps,
      rs_afi: liveRs,
      trade_in: liveTradeIn,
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
 * ==============================================================================
 * EKSTRAKSI POLREG SUMMARY SECARA LIVE DARI SHEET 'Polreg'
 * ==============================================================================
 */
function extractPolregSummary(ss, polregSheet, forceRefresh) {
  if (!polregSheet) polregSheet = findSheet(ss, ['Polreg', 'polreg', 'POLREG']);
  if (!polregSheet) return null;

  const cache = CacheService.getScriptCache();
  const cacheKey = 'polreg_summary_all_all';
  if (!forceRefresh) {
    const cached = cache.get(cacheKey);
    if (cached) {
      try { return JSON.parse(cached); } catch (e) {}
    }
  }

  const KECAMATAN_KOTA_BEKASI = [
    'Bekasi Barat', 'Bekasi Selatan', 'Bekasi Timur', 'Bekasi Utara',
    'Bantar Gebang', 'Jatiasih', 'Jati Sampurna', 'Medan Satria',
    'Mustika Jaya', 'Pondok Gede', 'Pondok Melati', 'Rawa Lumbu'
  ];

  const KEC_COORDS = {
    'Bekasi Barat': { lat: -6.2361, lng: 106.9744, desc: 'Kranji, Kota Baru, Bintara, Jakasampurna' },
    'Bekasi Selatan': { lat: -6.2575, lng: 106.9856, desc: 'Pekayon Jaya, Jaka Mulya, Jaka Setia, Kayuringin' },
    'Bekasi Timur': { lat: -6.2528, lng: 107.0167, desc: 'Duren Jaya, Aren Jaya, Margahayu' },
    'Bekasi Utara': { lat: -6.2083, lng: 107.0000, desc: 'Harapan Baru, Teluk Pucung, Perwira, Kaliabang' },
    'Bantar Gebang': { lat: -6.3194, lng: 106.9917, desc: 'Cikiwul, Ciketing Udik, Sumur Batu' },
    'Jatiasih': { lat: -6.2972, lng: 106.9639, desc: 'Jatikramat, Jatiluhur, Jatisari, Jatirasa' },
    'Jati Sampurna': { lat: -6.3500, lng: 106.9278, desc: 'Jatiraden, Jatikarya, Jatirangga' },
    'Medan Satria': { lat: -6.1833, lng: 106.9833, desc: 'Pejuang, Harapan Mulya, Kali Baru' },
    'Mustika Jaya': { lat: -6.2861, lng: 107.0278, desc: 'Pedurenan, Mustikasari, Cimuning' },
    'Pondok Gede': { lat: -6.2778, lng: 106.9139, desc: 'Jatiwaringin, Jatibening, Jaticempaka' },
    'Pondok Melati': { lat: -6.3139, lng: 106.9278, desc: 'Jatirahayu, Jatimelati, Jatiwarna' },
    'Rawa Lumbu': { lat: -6.2722, lng: 107.0000, desc: 'Bojong Rawalumbu, Pengasinan, Sepanjang Jaya' }
  };

  const data = polregSheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;

  const header = data[0].map(h => String(h).trim().toUpperCase());
  const colMerk = header.indexOf('MERK');
  const colGrp = header.indexOf('TIPE GROUP');
  const colSeg = header.indexOf('SEGMEN');
  const colEv = header.indexOf('EV VEHICLE');
  const colHev = header.indexOf('HEV VEHICLE');
  const colKec = header.indexOf('KECAMATAN');
  const colWil = header.indexOf('WILAYAH');
  const colQty = header.indexOf('JUMLAH');
  const colBln = header.indexOf('BULAN');

  const kecTotals = {};
  const kecBrands = {};
  const kecGroups = {};
  const kecSegments = {};
  const kecSegGroups = {};
  const kecGrpBrand = {};
  const brandTotals = {};
  const brandModels = {};

  KECAMATAN_KOTA_BEKASI.forEach(k => {
    kecTotals[k] = 0;
    kecBrands[k] = {};
    kecGroups[k] = {};
    kecSegments[k] = {};
    kecSegGroups[k] = {};
    kecGrpBrand[k] = {};
  });

  let totalMarketBekasi = 0;

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rawWil = colWil >= 0 ? String(row[colWil] || '').trim().toUpperCase() : '';
    const rawKec = colKec >= 0 ? String(row[colKec] || '').trim() : '';
    
    let matchedKec = null;
    for (let j = 0; j < KECAMATAN_KOTA_BEKASI.length; j++) {
      const k = KECAMATAN_KOTA_BEKASI[j];
      if (k.toLowerCase() === rawKec.toLowerCase() || rawKec.toLowerCase().includes(k.toLowerCase())) {
        matchedKec = k;
        break;
      }
    }

    const isBekasi = (rawWil.indexOf('BEKASI') !== -1) || (matchedKec !== null);
    if (!isBekasi || !matchedKec) continue;

    const brand = colMerk >= 0 ? String(row[colMerk] || '').trim() || 'Unknown' : 'Unknown';
    const group = colGrp >= 0 ? String(row[colGrp] || '').trim() || 'Unknown' : 'Unknown';
    const segment = colSeg >= 0 ? String(row[colSeg] || '').trim() || 'Unknown' : 'Unknown';
    const qtyVal = colQty >= 0 ? Number(row[colQty]) : 1;
    const qty = (isNaN(qtyVal) || qtyVal <= 0) ? 1 : qtyVal;

    kecTotals[matchedKec] += qty;
    kecBrands[matchedKec][brand] = (kecBrands[matchedKec][brand] || 0) + qty;
    kecGroups[matchedKec][group] = (kecGroups[matchedKec][group] || 0) + qty;
    kecSegments[matchedKec][segment] = (kecSegments[matchedKec][segment] || 0) + qty;

    if (!kecSegGroups[matchedKec][segment]) kecSegGroups[matchedKec][segment] = {};
    kecSegGroups[matchedKec][segment][group] = (kecSegGroups[matchedKec][segment][group] || 0) + qty;
    kecGrpBrand[matchedKec][group] = brand;

    totalMarketBekasi += qty;
    brandTotals[brand] = (brandTotals[brand] || 0) + qty;
    if (!brandModels[brand]) brandModels[brand] = {};
    brandModels[brand][group] = (brandModels[brand][group] || 0) + qty;
  }

  // Top 10 Brands
  const sortedBrands = Object.keys(brandTotals).map(b => [b, brandTotals[b]]).sort((a,b) => b[1] - a[1]).slice(0, 10);
  const top10Brands = sortedBrands.map((item, idx) => {
    const bName = item[0];
    const bQty = item[1];
    const mShare = totalMarketBekasi > 0 ? (bQty / totalMarketBekasi * 100) : 0;
    const sortedModels = Object.keys(brandModels[bName] || {}).map(m => [m, brandModels[bName][m]]).sort((a,b) => b[1] - a[1]).slice(0, 3);
    return {
      rank: idx + 1,
      brand: bName,
      qty: bQty,
      market_share: Number(mShare.toFixed(1)),
      top_models: sortedModels.map(sm => sm[0])
    };
  });

  // Rank Kecamatan
  const sortedKecs = KECAMATAN_KOTA_BEKASI.slice().sort((a,b) => kecTotals[b] - kecTotals[a]);
  const kecRanks = {};
  sortedKecs.forEach((k, idx) => { kecRanks[k] = idx + 1; });

  const kecData = {};
  KECAMATAN_KOTA_BEKASI.forEach(k => {
    const kQty = kecTotals[k];
    const rank = kecRanks[k];
    const tier = rank <= 3 ? 1 : (rank <= 6 ? 2 : (rank <= 9 ? 3 : 4));

    const sB = Object.keys(kecBrands[k]).map(b => [b, kecBrands[k][b]]).sort((a,b) => b[1] - a[1]);
    const sG = Object.keys(kecGroups[k]).map(g => [g, kecGroups[k][g]]).sort((a,b) => b[1] - a[1]);
    const sS = Object.keys(kecSegments[k]).map(s => [s, kecSegments[k][s]]).sort((a,b) => b[1] - a[1]);

    const topSegments = sS.slice(0, 10).map(item => {
      const segName = item[0];
      const segQty = item[1];
      const segPct = kQty > 0 ? Number((segQty / kQty * 100).toFixed(1)) : 0;
      const sortedSegModels = Object.keys(kecSegGroups[k][segName] || {}).map(g => [g, kecSegGroups[k][segName][g]]).sort((a,b) => b[1] - a[1]);
      const topSegGroups = sortedSegModels.slice(0, 8).map(sm => ({
        group: sm[0],
        brand: kecGrpBrand[k][sm[0]] || '',
        qty: sm[1],
        pct: segQty > 0 ? Number((sm[1] / segQty * 100).toFixed(1)) : 0
      }));
      return {
        segment: segName,
        qty: segQty,
        pct: segPct,
        top_groups: topSegGroups
      };
    });

    const topGroups = sG.slice(0, 10).map(item => ({
      group: item[0],
      brand: kecGrpBrand[k][item[0]] || '',
      qty: item[1],
      pct: kQty > 0 ? Number((item[1] / kQty * 100).toFixed(1)) : 0
    }));

    kecData[k] = {
      qty: kQty,
      rank: rank,
      tier: tier,
      is_bekasi_city: true,
      coords: KEC_COORDS[k] || { lat: -6.24, lng: 106.99, desc: '' },
      top_brands: sB.slice(0, 8).map(x => ({ brand: x[0], qty: x[1], pct: kQty > 0 ? Number((x[1]/kQty*100).toFixed(1)) : 0 })),
      top_segments: topSegments,
      top_groups: topGroups
    };
  });

  const polregSummary = {
    'ALL_ALL': {
      total_market_bekasi: totalMarketBekasi,
      total_market_all: totalMarketBekasi * 5,
      top10_brands: top10Brands,
      kecamatan_data: kecData
    }
  };

  try {
    const jsonStr = JSON.stringify(polregSummary);
    if (jsonStr.length < 95000) {
      cache.put(cacheKey, jsonStr, 21600); // Cache for 6 hours
    }
  } catch (err) {}

  return polregSummary;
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
 * Ekstraksi KPI Dashboard
 */
function extractKpiData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 5) return null;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const res = { kpi_cabang: {}, kpi_satrio: {} };
  
  data.forEach(row => {
    const title = String(row[0] || '').trim();
    if (!title) return;
    const vals = {};
    months.forEach((m, idx) => {
      const v = row[idx + 1];
      vals[m] = typeof v === 'number' ? v : 0;
    });
    if (title.includes('Target Bekasi')) res.kpi_cabang.target_bekasi = vals;
    else if (title.includes('RS AFI Bekasi')) res.kpi_cabang.rs_afi_bekasi = vals;
    else if (title.includes('Target Satrio')) res.kpi_satrio.target_satrio = vals;
    else if (title.includes('RS AFI Satrio')) res.kpi_satrio.rs_afi_satrio = vals;
  });
  return res;
}

/**
 * Ekstraksi NPS
 */
function extractNpsData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const npsObj = {};
  
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const spv = String(row[0] || '').trim().toUpperCase();
    if (!spv) continue;
    npsObj[spv] = {};
    months.forEach((m, idx) => {
      let val = row[idx + 1];
      if (typeof val === 'number') {
        if (val <= 1.0) val = Math.round(val * 100);
        else val = Math.round(val);
      }
      npsObj[spv][m] = val !== undefined ? val : null;
    });
    npsObj[spv]['Total'] = row[13] !== undefined ? row[13] : 100;
  }
  return npsObj;
}

/**
 * Ekstraksi Data RS AFI dari sheet 'RS Bekasi'
 */
function extractRsAfiData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;
  const header = data[0].map(h => String(h).trim().toLowerCase());
  const colSpk = header.findIndex(h => h.includes('spk'));
  const colSpv = header.findIndex(h => h === 'spv');
  const colSales = header.findIndex(h => h.includes('salesman') || h.includes('sales'));
  const colModel = header.findIndex(h => h === 'model');
  const colType = header.findIndex(h => h === 'type' || h === 'tipe');
  const colGrp = header.findIndex(h => h.includes('grp') || h.includes('group'));
  const colQty = header.findIndex(h => h === 'qty' || h === 'jumlah');
  const colBulan = header.findIndex(h => h.includes('bulan'));

  const monthMap = {
    'jan': 'January', 'feb': 'February', 'mar': 'March',
    'apr': 'April', 'may': 'May', 'jun': 'June',
    'jul': 'July', 'aug': 'August', 'sep': 'September',
    'oct': 'October', 'nov': 'November', 'dec': 'December'
  };
  const quarterMap = {
    'January': 'Q1', 'February': 'Q1', 'March': 'Q1',
    'April': 'Q2', 'May': 'Q2', 'June': 'Q2',
    'July': 'Q3', 'August': 'Q3', 'September': 'Q3',
    'October': 'Q4', 'November': 'Q4', 'December': 'Q4'
  };

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const spk = colSpk >= 0 ? String(row[colSpk] || '') : '';
    const rawBulan = colBulan >= 0 ? String(row[colBulan] || '').trim().toLowerCase().substring(0, 3) : '';
    const mFull = monthMap[rawBulan] || 'September';
    const qVal = quarterMap[mFull] || 'Q3';
    const rawSpv = colSpv >= 0 ? String(row[colSpv] || '').trim().toUpperCase() : '';
    let spvFinal = 'LAINNYA';
    if (rawSpv.includes('SATRIYO') || rawSpv.includes('SATRIO')) spvFinal = 'SATRIYO KRESNO AJI';
    else if (rawSpv.includes('YAMES')) spvFinal = 'YAMES';
    else if (rawSpv) spvFinal = rawSpv;

    records.push({
      spk: spk,
      spv: spvFinal,
      salesman: colSales >= 0 ? String(row[colSales] || 'Non-Sales').trim() : 'Non-Sales',
      model: colModel >= 0 ? String(row[colModel] || '') : '',
      type: colType >= 0 ? String(row[colType] || '') : '',
      type_grp: colGrp >= 0 ? String(row[colGrp] || 'Lainnya') : 'Lainnya',
      qty: colQty >= 0 ? (Number(row[colQty]) || 1) : 1,
      month: mFull,
      quarter: qVal
    });
  }
  return records;
}

/**
 * Ekstraksi Data Trade In dari sheet 'Trade In'
 */
function extractTradeInData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;
  const header = data[0].map(h => String(h).trim().toLowerCase());
  const colSales = header.findIndex(h => h === 'sales');
  const colSpv = header.findIndex(h => h === 'spv');
  const colNewCar = header.findIndex(h => h.includes('mobil baru'));
  const colBrand = header.findIndex(h => h.includes('merek') || h.includes('brand'));
  const colModel = header.findIndex(h => h === 'model');
  const colYear = header.findIndex(h => h.includes('tahun'));
  const colPlate = header.findIndex(h => h.includes('plat'));
  const colAppraisal = header.findIndex(h => h.includes('appraisal'));
  const colDeal = header.findIndex(h => h.includes('deal/'));
  const colDo = header.findIndex(h => h.includes('do/'));
  const colPenawaran = header.findIndex(h => h.includes('penawaran'));
  const colPermintaan = header.findIndex(h => h.includes('permintaan'));
  const colHargaDeal = header.findIndex(h => h.includes('harga deal'));
  const colBulan = header.findIndex(h => h.includes('bulan'));

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const sales = colSales >= 0 ? String(row[colSales] || '').trim() : '';
    const newCar = colNewCar >= 0 ? String(row[colNewCar] || '').trim() : '';
    if (!sales && !newCar) continue;

    const brand = colBrand >= 0 ? String(row[colBrand] || 'Lainnya').trim() : 'Lainnya';
    const model = colModel >= 0 ? String(row[colModel] || '').trim() : '';
    const year = colYear >= 0 ? String(row[colYear] || '').replace('.0', '').trim() : '';
    const appraisalStr = colAppraisal >= 0 ? String(row[colAppraisal] || '').trim() : '';
    const dealStr = colDeal >= 0 ? String(row[colDeal] || '').trim() : '';

    records.push({
      no: i,
      month: colBulan >= 0 ? String(row[colBulan] || '').trim() : '',
      bulan: colBulan >= 0 ? String(row[colBulan] || '').trim() : '',
      sales: sales,
      spv: colSpv >= 0 ? String(row[colSpv] || '').trim() : '',
      new_car: newCar,
      mobil_baru: newCar,
      old_brand: brand,
      merek: brand,
      old_model: model,
      model: model,
      year: year,
      tahun: year,
      plate: colPlate >= 0 ? String(row[colPlate] || '').trim() : '',
      plat: colPlate >= 0 ? String(row[colPlate] || '').trim() : '',
      appraisal: appraisalStr,
      is_appraisal: appraisalStr.toUpperCase().includes('APPRAISAL'),
      permintaan: colPermintaan >= 0 ? (Number(row[colPermintaan]) || 0) : 0,
      penawaran: colPenawaran >= 0 ? (Number(row[colPenawaran]) || 0) : 0,
      deal: dealStr,
      is_deal: dealStr.toLowerCase() === 'deal',
      do: colDo >= 0 ? String(row[colDo] || '').trim() : '',
      harga_deal: colHargaDeal >= 0 ? (Number(row[colHargaDeal]) || 0) : 0
    });
  }
  return records;
}

/**
 * Helper mencari sheet berdasarkan array kemungkinan nama
 */
function findSheet(ss, candidates) {
  for (let i = 0; i < candidates.length; i++) {
    const sheet = ss.getSheetByName(candidates[i]);
    if (sheet) return sheet;
  }
  const allSheets = ss.getSheets();
  for (let i = 0; i < allSheets.length; i++) {
    const name = allSheets[i].getName().toLowerCase();
    for (let j = 0; j < candidates.length; j++) {
      if (name.includes(candidates[j].toLowerCase())) return allSheets[i];
    }
  }
  return null;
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