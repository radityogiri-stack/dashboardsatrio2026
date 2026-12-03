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
    cache.remove('ar_cache');
    cache.remove('sr_cache');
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

    // 3b. Action: GET AR (32-Column AR Sheet)
    if (action === 'get_ar') {
      const arSheet = findSheet(ss, ['AR', 'ar']);
      const liveAr = arSheet ? extractArData(arSheet) : [];
      return createJsonResponse({
        status: 'success',
        ar_data: liveAr,
        timestamp: new Date().toISOString()
      }, callback);
    }

    // 3c. Action: GET SERVICE RETENTION
    if (action === 'get_service_retention') {
      const srSheet = findSheet(ss, ['Service Retention', 'service retention', 'SERVICE RETENTION']);
      const liveSr = srSheet ? extractServiceRetentionData(srSheet) : [];
      return createJsonResponse({
        status: 'success',
        service_retention: liveSr,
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

    let liveAr = null;
    const arSheet = findSheet(ss, ['AR', 'ar']);
    if (arSheet) {
      try { liveAr = extractArData(arSheet); } catch (err) {}
    }

    let liveSr = null;
    const srSheet = findSheet(ss, ['Service Retention', 'service retention', 'SERVICE RETENTION']);
    if (srSheet) {
      try { liveSr = extractServiceRetentionData(srSheet); } catch (err) {}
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
      ar_data: liveAr,
      service_retention: liveSr,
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
  const colSeg = header.indexOf('SEGMENT') >= 0 ? header.indexOf('SEGMENT') : header.indexOf('SEGMEN');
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
    taxToyotaYr: getNum(11, 5),               // E11: Tax/Tahun Toyota Bruto
    taxToyotaYrEff: getNum(11, 6),            // F11: Tax/Tahun Toyota Efektif (97%)
    taxNonToyotaYr: getNum(11, 7),            // G11: Tax/Tahun Non Toyota
    fuelToyota: getNum(12, 3),                // C12: Bensin Toyota
    fuelNonToyota: getNum(12, 4),             // D12: Charging Non Toyota
    gasolineCost: getNum(12, 5) || 15950,     // E12: Biaya Bensin per Liter
    fuelCons: getNum(12, 6) || 22,            // F12: Konsumsi Bensin (km/l)
    chargingCost: getNum(12, 7) || 220000,    // G12: Biaya Sekali Charging
    rangeKm: getNum(12, 8) || 480,            // H12: Jarak Tempuh Sekali Charge (km)
    leasingToyota: getNum(13, 3),             // C13: Leasing Rates Toyota
    leasingNonToyota: getNum(13, 4),          // D13: Leasing Rates Non Toyota
    dpToyota: getNum(13, 5),                  // E13: DP Toyota
    dpNonToyota: getNum(13, 7),               // G13: DP Non Toyota
    coeToyota: getNum(14, 3),                 // C14: COE Toyota
    coeNonToyota: getNum(14, 4),              // D14: COE Non Toyota
    leasingRate: getNum(14, 6) || 0.12,       // F14: Rate Leasing
    rvToyota: getNum(15, 3),                  // C15: Resale Value Toyota
    rvNonToyota: getNum(15, 4),               // D15: Resale Value Non Toyota
    deprecToyota: getNum(16, 3),              // C16: % Depresiasi Toyota
    deprecNonToyota: getNum(16, 4),           // D16: % Depresiasi Non Toyota
    ncoToyota: getNum(17, 3),                 // C17: NCO Toyota
    ncoNonToyota: getNum(17, 4),              // D17: NCO Non Toyota
    ncoYrToyota: getNum(18, 3),               // C18: NCO/Year Toyota
    ncoYrNonToyota: getNum(18, 4),            // D18: NCO/Year Non Toyota
    ncoMoToyota: getNum(19, 3),               // C19: NCO/Month Toyota
    ncoMoNonToyota: getNum(19, 4),            // D19: NCO/Month Non Toyota
    ncoDayToyota: getNum(20, 3),              // C20: NCO/Day Toyota
    ncoDayNonToyota: getNum(20, 4),           // D20: NCO/Day Non Toyota
    insightText: getStr(22, 2)                // B22: AI Insight & Suggestion
  };
}

/**
 * Ekstraksi KPI Dashboard & Financial lengkap (KPI Cabang, KPI Satrio, Financial Cabang, Financial Satrio)
 */
function extractKpiData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 5) return null;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const kpi = {
    kpi_cabang: {},
    kpi_satrio: {},
    financial_cabang: {},
    financial_satrio: {}
  };

  let currentSection = 'kpi_cabang';

  for (let rIdx = 1; rIdx < data.length; rIdx++) {
    const row = data[rIdx];
    const c0 = String(row[0] || '').trim().toLowerCase();
    const c1 = String(row[1] || '').trim().toLowerCase();

    if (c0.indexOf('kpi cabang') !== -1) currentSection = 'kpi_cabang';
    else if (c0.indexOf('kpi satrio') !== -1) currentSection = 'kpi_satrio';
    else if (c0.indexOf('financial cabang') !== -1) currentSection = 'financial_cabang';
    else if (c0.indexOf('financial satrio') !== -1) currentSection = 'financial_satrio';

    if (!c1) continue;

    const mDict = {};
    months.forEach((m, idx) => {
      const raw = row[idx + 2];
      let val = 0.0;
      if (typeof raw === 'number') {
        val = raw;
      } else if (typeof raw === 'string' && raw.trim() !== '') {
        const cleaned = raw.trim().replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9.-]/g, '');
        val = parseFloat(cleaned) || 0.0;
      }
      mDict[m] = val;
    });

    if (currentSection === 'kpi_cabang') {
      if (c1.indexOf('target') !== -1) kpi.kpi_cabang.target_bekasi = mDict;
      else if (c1.indexOf('rs afi') !== -1) kpi.kpi_cabang.rs_afi_bekasi = mDict;
      else if (c1.indexOf('ach') !== -1) kpi.kpi_cabang.ach_bekasi = mDict;
    } else if (currentSection === 'kpi_satrio') {
      if (c1.indexOf('target') !== -1) kpi.kpi_satrio.target_satrio = mDict;
      else if (c1.indexOf('rs afi') !== -1) kpi.kpi_satrio.rs_afi_satrio = mDict;
      else if (c1.indexOf('ach') !== -1) kpi.kpi_satrio.ach_satrio = mDict;
      else if (c1.indexOf('cash satrio') !== -1) kpi.kpi_satrio.cash_satrio = mDict;
      else if (c1.indexOf('credit satrio') !== -1) kpi.kpi_satrio.credit_satrio = mDict;
      else if (c1.indexOf('tvc') !== -1 && (c1.indexOf('unit') !== -1 || c1.indexOf('comp') === -1)) kpi.kpi_satrio.tvc_unit = mDict;
      else if (c1.indexOf('mtf') !== -1 && (c1.indexOf('unit') !== -1 || c1.indexOf('comp') === -1)) kpi.kpi_satrio.mtf_unit = mDict;
      else if (c1.indexOf('others') !== -1 && (c1.indexOf('unit') !== -1 || c1.indexOf('comp') === -1)) kpi.kpi_satrio.others_unit = mDict;
    } else if (currentSection === 'financial_cabang') {
      if (c1.indexOf('revenue') !== -1 && c1.indexOf('target') !== -1) kpi.financial_cabang.rev_target = mDict;
      else if (c1.indexOf('revenue') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_cabang.rev_actual = mDict;
      else if (c1.indexOf('gp') !== -1 && c1.indexOf('target') !== -1) kpi.financial_cabang.gp_target = mDict;
      else if (c1.indexOf('gp') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_cabang.gp_actual = mDict;
      else if (c1.indexOf('opex') !== -1 && c1.indexOf('target') !== -1) kpi.financial_cabang.opex_target = mDict;
      else if (c1.indexOf('opex') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_cabang.opex_actual = mDict;
      else if (c1.indexOf('pbt') !== -1 && c1.indexOf('target') !== -1) kpi.financial_cabang.pbt_target = mDict;
      else if (c1.indexOf('pbt') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_cabang.pbt_actual = mDict;
    } else if (currentSection === 'financial_satrio') {
      if (c1.indexOf('revenue') !== -1 && c1.indexOf('target') !== -1) kpi.financial_satrio.rev_target = mDict;
      else if (c1.indexOf('revenue') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_satrio.rev_actual = mDict;
      else if (c1.indexOf('gp') !== -1 && c1.indexOf('target') !== -1) kpi.financial_satrio.gp_target = mDict;
      else if (c1.indexOf('gp') !== -1 && c1.indexOf('actual') !== -1) kpi.financial_satrio.gp_actual = mDict;
    }
  }
  return kpi;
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

function deriveRsTypeGrp(model, typeStr, rawTypeGrp) {
  const existing = String(rawTypeGrp || '').trim();
  if (existing && existing.toLowerCase() !== 'lainnya' && existing !== '-' && existing !== '#n/a') {
    return existing;
  }
  const m = String(model || '').trim().toUpperCase();
  const t = String(typeStr || '').trim().toUpperCase();
  if (m.indexOf('CALYA') !== -1) return 'Calya';
  if (m.indexOf('AVANZA') !== -1) return 'All New Avanza';
  if (m.indexOf('VELOZ') !== -1) return (m.indexOf('HYBRID') !== -1 || t.indexOf('HV') !== -1 || t.indexOf('HYBRID') !== -1) ? 'Veloz (Hybrid)' : 'All New Veloz';
  if (m.indexOf('ZENIX') !== -1) return (m.indexOf('HYBRID') !== -1 || t.indexOf('HV') !== -1 || t.indexOf('HYBRID') !== -1) ? 'Innova Zenix (Hybrid)' : 'Innova Zenix (Gasoline)';
  if (m.indexOf('INNOVA') !== -1) return 'Innova';
  if (m.indexOf('FORTUNER') !== -1) return 'Fortuner';
  if (m.indexOf('RAIZE') !== -1) return 'Raize';
  if (m.indexOf('RUSH') !== -1) return 'Rush';
  if (m.indexOf('AGYA') !== -1) return 'Agya';
  if (m.indexOf('YARIS CROSS') !== -1) return (m.indexOf('HYBRID') !== -1 || t.indexOf('HV') !== -1 || t.indexOf('HYBRID') !== -1) ? 'Yaris Cross (Hybrid)' : 'Yaris Cross';
  if (m.indexOf('YARIS') !== -1) return 'Yaris';
  if (m.indexOf('VELLFIRE') !== -1) return 'Vellfire';
  if (m.indexOf('ALPHARD') !== -1) return 'Alphard';
  if (m.indexOf('HILUX') !== -1) {
    if (m.indexOf('RANGGA') !== -1 || t.indexOf('RANGGA') !== -1) return 'Hilux Rangga';
    if (m.indexOf('S-CAB') !== -1 || t.indexOf('SINGLE CABIN') !== -1) return 'Hilux S-Cab';
    return 'Hilux D-Cab';
  }
  if (m.indexOf('HIACE') !== -1) return 'Hi Ace';
  if (m.indexOf('LANDCRUISER') !== -1 || m.indexOf('LC300') !== -1) return 'LC300';
  if (m.indexOf('BZ4X') !== -1) return 'bz4x';
  if (m.indexOf('VOXY') !== -1) return 'Voxy';
  if (m.indexOf('COROLLA CROSS') !== -1) return 'Corolla Cross';
  if (m.indexOf('CAMRY') !== -1) return 'Camry';
  if (m.indexOf('VIOS') !== -1) return 'Vios';
  if (m.indexOf('GR86') !== -1 || m.indexOf('FT86') !== -1) return 'FT86';
  return model ? String(model).trim() : 'Lainnya';
}

/**
 * Ekstraksi Data RS AFI dari sheet 'RS Bekasi'
 */
function extractRsAfiData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;
  const header = data[0].map(h => String(h).trim().toLowerCase());
  const colSpk = header.findIndex(h => h.indexOf('spk no') !== -1 || h === 'spk');
  const colSpv = header.findIndex(h => h === 'spv');
  const colSales = header.findIndex(h => h.indexOf('salesman') !== -1);
  const colPay = header.findIndex(h => h.indexOf('payment code') !== -1);
  const colModel = header.findIndex(h => h === 'model');
  const colType = header.findIndex(h => h === 'type' || h === 'tipe');
  const colGrp = header.findIndex(h => h.indexOf('grp') !== -1 || h.indexOf('group') !== -1);
  const colQty = header.findIndex(h => h === 'qty' || h === 'jumlah');
  const colBulan = header.findIndex(h => h.indexOf('bulan') !== -1);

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

  const satrioSalesmen = [
    'ALEX IWANI', 'RHISNA EKA KURNIAWATY', 'RIKI', 'DESVIANA', 'DEFIE',
    'RAFNIE ARIZTIANI', 'RATRIE FERIANIE', 'DASUKI ADNAN', 'ADITYO FIRMANSYAH',
    'SUHENDRO IRWANSYAH', 'WACHYUDIN', 'SHERLY MUHARI', 'WIDO PRASETYO',
    'FRANS MUHAMMAD SYAHRIAL'
  ];
  const yamesSalesmen = [
    'LUKAS MICHAEL', 'MALVIN OSMOND', 'EDHY SUHARDIMAN HERMAWAN',
    'LINGGA IMAN DAYA WAHYU WIJAYA', 'LINGGA IMAN DAYA', 'YAYAN KURNIAWAN',
    'ASIH FITRIANA', 'AGENG PRAMONO', 'MUADAM', 'ARIF HIDAYAT', 'ARI UTOMO'
  ];

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const spk = colSpk >= 0 ? String(row[colSpk] || '') : '';
    const rawBulan = colBulan >= 0 ? String(row[colBulan] || '').trim().toLowerCase().substring(0, 3) : '';
    const mFull = monthMap[rawBulan] || 'November';
    const qVal = quarterMap[mFull] || 'Q4';

    const smRaw = String((colSales >= 0 ? row[colSales] : '') || (colPay >= 0 ? row[colPay] : '') || '').trim();
    const smUpper = smRaw.toUpperCase();

    const rawSpv = colSpv >= 0 ? String(row[colSpv] || '').trim().toUpperCase() : '';
    let spvFinal = 'LAINNYA';
    if (rawSpv.indexOf('SATRIYO') !== -1 || rawSpv.indexOf('SATRIO') !== -1) spvFinal = 'SATRIYO KRESNO AJI';
    else if (rawSpv.indexOf('YAMES') !== -1) spvFinal = 'YAMES';
    else if (rawSpv) spvFinal = rawSpv;
    else if (mFull === 'October' || mFull === 'November') {
      if (satrioSalesmen.some(s => smUpper.indexOf(s) !== -1)) spvFinal = 'SATRIYO KRESNO AJI';
      else if (yamesSalesmen.some(s => smUpper.indexOf(s) !== -1)) spvFinal = 'YAMES';
    }

    const modelStr = colModel >= 0 ? String(row[colModel] || '') : '';
    const typeStr = colType >= 0 ? String(row[colType] || '') : '';
    const typeGrp = deriveRsTypeGrp(modelStr, typeStr, colGrp >= 0 ? row[colGrp] : '');

    records.push({
      spk: spk,
      spv: spvFinal,
      salesman: smRaw || 'Non-Sales',
      model: modelStr,
      type: typeStr,
      type_grp: typeGrp,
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
  const colNewCar = header.findIndex(h => h.indexOf('mobil baru') !== -1);
  const colBrand = header.findIndex(h => h.indexOf('merek') !== -1 || h.indexOf('brand') !== -1);
  const colModel = header.findIndex(h => h === 'model');
  const colVarian = header.findIndex(h => h.indexOf('varian') !== -1);
  const colTrans = header.findIndex(h => h.indexOf('transmisi') !== -1);
  const colFuel = header.findIndex(h => h.indexOf('bahan bakar') !== -1);
  const colYear = header.findIndex(h => h.indexOf('tahun') !== -1);
  const colPlate = header.findIndex(h => h.indexOf('plat') !== -1);
  const colAppraisal = header.findIndex(h => h.indexOf('appraisal') !== -1);
  const colDeal = header.findIndex(h => h.indexOf('deal/') !== -1);
  const colDo = header.findIndex(h => h.indexOf('do/') !== -1);
  const colPenawaran = header.findIndex(h => h.indexOf('penawaran') !== -1);
  const colPermintaan = header.findIndex(h => h.indexOf('permintaan') !== -1);
  const colHargaDeal = header.findIndex(h => h.indexOf('harga deal') !== -1);
  const colSoldTo = header.findIndex(h => h.indexOf('terjual ke') !== -1);
  const colReason = header.findIndex(h => h.indexOf('reason') !== -1);
  const colBulan = header.findIndex(h => h.indexOf('bulan') !== -1);

  const normalizeMonth = (rawM) => {
    const m = String(rawM || '').trim().toLowerCase();
    const map = {
      'januari': 'Januari', 'jan': 'Januari', 'februari': 'Februari', 'feb': 'Februari',
      'maret': 'Maret', 'mar': 'Maret', 'april': 'April', 'apr': 'April',
      'mei': 'Mei', 'may': 'Mei', 'juni': 'Juni', 'jun': 'Juni',
      'juli': 'Juli', 'jul': 'Juli', 'agustus': 'Agustus', 'agu': 'Agustus', 'aug': 'Agustus',
      'september': 'September', 'sep': 'September', 'oktober': 'Oktober', 'okt': 'Oktober', 'oct': 'Oktober',
      'november': 'November', 'nov': 'November', 'desember': 'Desember', 'des': 'Desember', 'dec': 'Desember'
    };
    return map[m] || String(rawM || '').trim();
  };

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const sales = colSales >= 0 ? String(row[colSales] || '').trim() : '';
    const newCar = colNewCar >= 0 ? String(row[colNewCar] || '').trim() : '';
    if (!sales && !newCar) continue;

    const mIndo = colBulan >= 0 ? normalizeMonth(row[colBulan]) : '';
    const brand = colBrand >= 0 ? String(row[colBrand] || 'Lainnya').trim() : 'Lainnya';
    const model = colModel >= 0 ? String(row[colModel] || '').trim() : '';
    const rawYear = colYear >= 0 ? row[colYear] : '';
    const year = typeof rawYear === 'number' ? String(Math.round(rawYear)) : String(rawYear || '').replace(/\./g, '').trim();
    const appraisalStr = colAppraisal >= 0 ? String(row[colAppraisal] || '').trim() : '';
    const dealStr = colDeal >= 0 ? String(row[colDeal] || '').trim() : '';
    const soldTo = colSoldTo >= 0 ? String(row[colSoldTo] || '').trim() : '';
    const reason = colReason >= 0 ? String(row[colReason] || '').trim() : '';

    records.push({
      no: i,
      month: mIndo,
      bulan: mIndo,
      sales: sales,
      spv: colSpv >= 0 ? String(row[colSpv] || '').trim() : '',
      new_car: newCar,
      mobil_baru: newCar,
      old_brand: brand,
      merek: brand,
      old_model: model,
      model: model,
      variant: colVarian >= 0 ? String(row[colVarian] || '').trim() : '',
      transmission: colTrans >= 0 ? String(row[colTrans] || '').trim() : '',
      fuel: colFuel >= 0 ? String(row[colFuel] || '').trim() : '',
      year: year,
      tahun: year,
      plate: colPlate >= 0 ? String(row[colPlate] || '').trim() : '',
      plat: colPlate >= 0 ? String(row[colPlate] || '').trim() : '',
      appraisal: appraisalStr,
      is_appraisal: appraisalStr.toUpperCase().indexOf('APPRAISAL') !== -1,
      permintaan: colPermintaan >= 0 ? (Number(row[colPermintaan]) || 0) : 0,
      penawaran: colPenawaran >= 0 ? (Number(row[colPenawaran]) || 0) : 0,
      deal: dealStr,
      is_deal: dealStr.toLowerCase() === 'deal',
      do: colDo >= 0 ? String(row[colDo] || '').trim() : '',
      harga_deal: colHargaDeal >= 0 ? (Number(row[colHargaDeal]) || 0) : 0,
      sold_to: soldTo,
      terjual_ke: soldTo,
      reason: reason
    });
  }
  return records;
}

/**
 * Ekstraksi data lengkap sheet 'AR' (32 Kolom Terbaru: INV. DATE, CONDITION, AGING INV/OD, SALESMAN, SPV)
 */
function extractArData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return [];

  const monthNamesIndo = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const monthNamesEng = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const parseDateObjOrMmDd = (val) => {
    if (!val) return { iso: '', mId: '', mEn: '' };
    if (val instanceof Date && !isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = val.getMonth() + 1;
      const d = val.getDate();
      return {
        iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
        mId: monthNamesIndo[m] || 'Unknown',
        mEn: monthNamesEng[m] || 'Unknown'
      };
    }
    const s = String(val).trim();
    if (!s || s === '-') return { iso: '', mId: '', mEn: '' };
    if (s.indexOf('/') !== -1) {
      const p = s.split(' ')[0].split('/');
      if (p.length === 3) {
        const a = parseInt(p[0], 10);
        const b = parseInt(p[1], 10);
        let y = parseInt(p[2].substring(0, 4), 10);
        if (y < 100) y += 2000;
        let m = 0, d = 0;
        if (a <= 12 && b <= 31) { m = a; d = b; }
        else if (b <= 12 && a <= 31) { d = a; m = b; }
        if (y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return {
            iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
            mId: monthNamesIndo[m] || 'Unknown',
            mEn: monthNamesEng[m] || 'Unknown'
          };
        }
      }
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const y = parseInt(s.substring(0, 4), 10);
      const m = parseInt(s.substring(5, 7), 10);
      const d = parseInt(s.substring(8, 10), 10);
      if (y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return {
          iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
          mId: monthNamesIndo[m] || 'Unknown',
          mEn: monthNamesEng[m] || 'Unknown'
        };
      }
    }
    return { iso: s.substring(0, 10), mId: 'Unknown', mEn: 'Unknown' };
  };

  const pNum = (v) => {
    if (typeof v === 'number') return v;
    if (!v || String(v).trim() === '-') return 0;
    let s = String(v).replace(/[^0-9.,-]/g, '');
    if (!s || s === '-') return 0;
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
      s = s.replace(/,/g, '');
    } else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
      s = s.replace(/\./g, '').replace(/,/g, '.');
    } else if (s.indexOf(',') !== -1 && s.indexOf('.') === -1) {
      const parts = s.split(',');
      s = (parts.length > 2 || (parts[1] && parts[1].length === 3 && parts[0].length <= 3))
        ? s.replace(/,/g, '')
        : s.replace(/,/g, '.');
    } else {
      s = s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  };

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const invNo = String(r[1] || '').trim();
    if (!invNo || invNo.toUpperCase() === 'INV. NUMBER') continue;
    const invD = parseDateObjOrMmDd(r[2]);
    const dueD = parseDateObjOrMmDd(r[3]);
    const condRaw = String(r[22] || '').trim();
    const cond = condRaw.toLowerCase().indexOf('over') !== -1 ? 'Overdue' : 'Current';

    records.push({
      inv_no: invNo,
      inv_date: invD.iso,
      due_date: dueD.iso,
      month: invD.mId || 'Unknown',
      month_en: invD.mEn || 'Unknown',
      customer: String(r[4] || '-').trim(),
      katashiki: String(r[5] || '').trim(),
      leasing: String(r[6] || '-').trim(),
      pay_type: String(r[7] || '-').trim(),
      total_ar: Math.round(pNum(r[8])),
      current: Math.round(pNum(r[9])),
      overdue: Math.round(pNum(r[10])),
      b1_7: Math.round(pNum(r[11])),
      b8_14: Math.round(pNum(r[12])),
      b15_30: Math.round(pNum(r[13])),
      b31_45: Math.round(pNum(r[14])),
      b46_60: Math.round(pNum(r[15])),
      b61_90: Math.round(pNum(r[16])),
      b_gt90: Math.round(pNum(r[17])),
      salesman: String(r[18] || '-').trim(),
      ket: String(r[19] || '-').trim(),
      aging_ar: Math.round(pNum(r[20])),
      aging_od: Math.round(pNum(r[21])),
      condition: cond,
      top: Math.round(pNum(r[23])),
      type_sales: String(r[24] || '').trim(),
      model: String(r[25] || '').trim(),
      saldo: Math.round(pNum(r[26])),
      coll: String(r[27] || '-').trim(),
      status: String(r[28] || '-').trim(),
      gt30: String(r[29] || '0').trim(),
      chassis: String(r[30] || '').trim(),
      spv: String(r[31] || '').trim()
    });
  }
  return records;
}

/**
 * Ekstraksi data sheet 'Service Retention' (Service 1st-7th, SPV, Salesman, City, Kecamatan)
 */
function extractServiceRetentionData(sheet) {
  const data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return [];

  const monthNamesIndo = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const monthNamesEng = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const parseSrDate = (val) => {
    if (!val) return { iso: '', yr: '', mId: '', mEn: '' };
    if (val instanceof Date && !isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = val.getMonth() + 1;
      const d = val.getDate();
      return {
        iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
        yr: String(y),
        mId: monthNamesIndo[m] || '',
        mEn: monthNamesEng[m] || ''
      };
    }
    const s = String(val).trim();
    if (!s || s === '-') return { iso: '', yr: '', mId: '', mEn: '' };
    if (s.indexOf('/') !== -1) {
      const p = s.split(' ')[0].split('/');
      if (p.length === 3) {
        const a = parseInt(p[0], 10);
        const b = parseInt(p[1], 10);
        let y = parseInt(p[2].substring(0, 4), 10);
        if (y < 100) y += 2000;
        let d = 0, m = 0;
        if (b <= 12 && a <= 31) { d = a; m = b; }
        else if (a <= 12 && b <= 31) { m = a; d = b; }
        if (y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return {
            iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'),
            yr: String(y),
            mId: monthNamesIndo[m] || '',
            mEn: monthNamesEng[m] || ''
          };
        }
      }
    }
    return { iso: s.substring(0, 10), yr: '', mId: '', mEn: '' };
  };

  const records = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const cust = String(r[1] || '').trim();
    if (!cust || cust.toUpperCase() === 'CUSTOMER') continue;

    const trxD = parseSrDate(r[2]);
    const svc1D = parseSrDate(r[16]);
    let phone = String(r[8] || '').trim();
    if (phone.endsWith('.0')) phone = phone.slice(0, -2);
    if (phone === '-') phone = '';

    records.push({
      c: cust,
      dt: trxD.iso,
      yr: trxD.yr,
      mo: trxD.mEn,
      moi: trxD.mId,
      mod: String(r[4] || '').trim(),
      ch: String(r[5] || '').trim(),
      s: String(r[6] || '').trim(),
      spv: String(r[7] || '').trim(),
      ph: phone,
      kec: String(r[10] || '').trim(),
      city: String(r[11] || '').trim(),
      prg: String(r[13] || '-').trim(),
      r1: String(r[15] || '-').trim(),
      d1: svc1D.iso,
      r2: String(r[17] || '-').trim(),
      r3: String(r[19] || '-').trim(),
      r4: String(r[21] || '-').trim(),
      r5: String(r[23] || '-').trim(),
      r6: String(r[25] || '-').trim(),
      r7: String(r[27] || '-').trim()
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