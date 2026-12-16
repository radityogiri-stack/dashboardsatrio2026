// Tautan Document Control & Zero-Flash Firebase Login Gate untuk dashboard_satrio_2026.
// Tidak mengubah fitur/data menu dashboard mana pun.
(async () => {
  const cfg = window.TUNAS_AUTH_CONFIG || {};
  const rootEl = document.documentElement;

  const unlockGate = () => {
    rootEl.classList.remove('tunas-gate-locked');
    const ov = document.getElementById('tunasAuthGateOverlay');
    if (ov) ov.classList.add('tgate-hidden');
    document.body.style.overflow = '';
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  };

  const lockGate = () => {
    rootEl.classList.add('tunas-gate-locked');
    const ov = document.getElementById('tunasAuthGateOverlay');
    if (ov) ov.classList.remove('tgate-hidden');
    document.body.style.overflow = 'hidden';
  };

  // 1. Setup tombol tautan Document Control (tersembunyi kecuali terverifikasi radityogiri@gmail.com)
  const OWNER_EMAIL = 'radityogiri@gmail.com';
  const docLink = document.getElementById('btnDocControlLink');
  const ccOrigLink = document.getElementById('ccOpenOriginalSheetBtn');
  const DASHBOARD_CHUNK_KEYS = [
    'dashboard_kpi', 'data_nps', 'nco_live_data', 'nco_data',
    'trade_in', 'rs_afi', 'attacklist_bekasi', 'customer_card',
    'polreg_summary', 'ar_data', 'service_retention',
  ];
  window.__TUNAS_AUTH_READY = false;
  window.__TUNAS_API_BASE = (cfg.documentControlUrl || '').trim().replace(/\/+$/, '');
  let loadedForUid = null;

  const clearSensitiveDashboardCache = () => {
    window.__TUNAS_AUTH_READY = false;
    loadedForUid = null;
    window.PRELOADED_DASHBOARD_DATA = {};
    if (typeof window.__TUNAS_STOP_SYNC === 'function') {
      try { window.__TUNAS_STOP_SYNC(); } catch (_) {}
    }
    try {
      localStorage.removeItem('tunas_live_app_data');
      localStorage.removeItem('tunas_live_ar_data');
      localStorage.removeItem('tunas_live_sr_data');
      localStorage.removeItem('tunas_sheets_sync_url');
    } catch (_) {}
  };

  const hideDocControlBtn = () => {
    if (docLink) {
      docLink.classList.add('hidden');
      docLink.href = '#';
      docLink.onclick = (e) => { e.preventDefault(); };
    }
    if (ccOrigLink) {
      ccOrigLink.classList.add('hidden');
      ccOrigLink.href = '#';
    }
  };
  const showDocControlBtn = (profile) => {
    if (docLink) {
      if (cfg.documentControlUrl && cfg.documentControlUrl.trim()) {
        docLink.href = cfg.documentControlUrl.trim();
        docLink.target = '_blank';
        docLink.rel = 'noopener';
        docLink.onclick = null;
        docLink.classList.remove('hidden');
      } else {
        docLink.classList.add('hidden');
      }
    }
    const ccUrl = profile && profile.owner_sheet_urls && profile.owner_sheet_urls.customer_card;
    if (ccOrigLink && ccUrl && /^https:\/\/docs\.google\.com\/spreadsheets\//.test(ccUrl)) {
      ccOrigLink.href = ccUrl;
      ccOrigLink.classList.remove('hidden');
    } else if (ccOrigLink) {
      ccOrigLink.classList.add('hidden');
      ccOrigLink.href = '#';
    }
  };
  hideDocControlBtn();

  // 2. Hanya kunci seluruh dashboard jika authGateEnabled === true & config lengkap
  const fb = cfg.firebase || {};
  if (!cfg.authGateEnabled || !fb.apiKey || !fb.projectId) {
    unlockGate();
    return;
  }

  // Reuse pre-rendered #tunasAuthGateOverlay (zero flash); create fallback only if missing
  let overlay = document.getElementById('tunasAuthGateOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'tunasAuthGateOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="tgate-card">
        <div class="tgate-header">
          <div class="tgate-badge">Akses Terproteksi &bull; Khusus Undangan</div>
          <h2 class="tgate-title">Tunas Toyota Bekasi Dashboard</h2>
          <p class="tgate-sub">Hanya email yang sudah didaftarkan oleh Administrator yang dapat masuk.</p>
        </div>
        <div class="tgate-body">
          <div id="gateErr" class="tgate-err tgate-hidden"></div>
          <div id="gateStatus" class="tgate-status tgate-hidden"><span class="tgate-spinner"></span><span id="gateStatusText">Memverifikasi izin akses email...</span></div>
          <form id="gateForm">
            <div class="tgate-field">
              <label class="tgate-label" for="gateEmail">Email</label>
              <input id="gateEmail" class="tgate-input" type="email" required autocomplete="email" placeholder="nama@perusahaan.com" />
            </div>
            <div class="tgate-field">
              <label class="tgate-label" for="gatePw">Password</label>
              <input id="gatePw" class="tgate-input" type="password" required minlength="6" autocomplete="current-password" placeholder="Minimal 6 karakter" />
            </div>
            <button type="submit" class="tgate-btn-primary">Masuk</button>
          </form>
          <div class="tgate-divider"><span>atau</span></div>
          <button id="gateGoogleBtn" type="button" class="tgate-btn-google"><span>Masuk dengan Google</span></button>
        </div>
      </div>
    `;
    document.body.prepend(overlay);
  }
  lockGate();

  const errEl = document.getElementById('gateErr');
  const statusEl = document.getElementById('gateStatus');
  const statusTextEl = document.getElementById('gateStatusText');
  const logoutBtn = document.getElementById('btnDashboardLogout');
  const docApiBase = (cfg.documentControlUrl || '').trim().replace(/\/+$/, '');
  

  const SPY_LOGO_DATA_URI = 'data:image/png;base64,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';
  let lastRejectionState = null;
  let lastRejectionStateMsg = '';

  const escHtml = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const showSpyErr = (subtitle) => {
    if (!errEl) return;
    const sub = subtitle || 'Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.';
    errEl.innerHTML = `<div class="tgate-spy-row"><img src="${SPY_LOGO_DATA_URI}" alt="Spy" class="tgate-spy-img" /><div style="min-width:0;flex:1;"><div class="tgate-spy-title">Oops, you're a spy!</div><div class="tgate-spy-sub">${escHtml(sub)}</div></div></div>`;
    errEl.classList.remove('tgate-hidden');
  };

  const showErr = (msg) => {
    if (!errEl) return;
    const clean = String(msg || '').replace(/^Firebase:\s*/i, '').trim();
    errEl.textContent = clean || 'Login gagal. Silakan coba lagi.';
    errEl.classList.remove('tgate-hidden');
  };
  const hideErr = () => {
    if (errEl) errEl.classList.add('tgate-hidden');
  };
  const showStatus = (msg) => {
    if (statusTextEl && msg) statusTextEl.textContent = msg;
    if (statusEl) statusEl.classList.remove('tgate-hidden');
  };
  const hideStatus = () => {
    if (statusEl) statusEl.classList.add('tgate-hidden');
  };

  const showFriendlyAuthError = (err) => {
    const code = (err && err.code) || '';
    const msg = String((err && err.message) || '');
    if (code === 'auth/popup-closed-by-user') {
      showErr('Jendela login Google ditutup sebelum selesai. Silakan coba klik lagi.');
      return;
    }
    if (code === 'auth/unauthorized-domain') {
      showErr('Domain website belum diizinkan untuk login.');
      return;
    }
    if (code === 'auth/network-request-failed') {
      showErr('Koneksi terputus saat menghubungi Google Login. Silakan coba lagi.');
      return;
    }
    if (
      code === 'auth/operation-not-supported-in-this-environment' ||
      /missing initial state|sessionStorage/i.test(msg)
    ) {
      showErr('Browser membatasi sesi login. Silakan buka tautan ini langsung di Safari atau Chrome utama (bukan browser di dalam WhatsApp).');
      return;
    }
    if (code === 'auth/too-many-requests' || /429|terlalu banyak/i.test(msg)) {
      showSpyErr('Terlalu banyak percobaan. Akses diblokir sementara.');
      return;
    }
    // All unregistered / restricted / invalid credential errors -> Spy Alert (never leak raw Firebase text!)
    if (
      code === 'auth/admin-restricted-operation' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-disabled' ||
      code === 'auth/invalid-email' ||
      /admin-restricted|belum didaftarkan|tidak terdaftar|ditolak|dinonaktifkan|firebase/i.test(msg)
    ) {
      showSpyErr('Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.');
      return;
    }
    showSpyErr('Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.');
  };

  try {
    const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js');
    const fbApp = appMod.initializeApp(fb);
    const auth = authMod.getAuth(fbApp);
    window.__TUNAS_GET_ID_TOKEN = async () => (auth.currentUser ? await auth.currentUser.getIdToken() : null);

    const loadProtectedDashboardChunks = async (token) => {
      let done = 0;
      const total = DASHBOARD_CHUNK_KEYS.length;
      const loaded = {};
      await Promise.allSettled(
        DASHBOARD_CHUNK_KEYS.map(async (key) => {
          try {
            const resp = await fetch(`${docApiBase}/api/dashboard/data/${encodeURIComponent(key)}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (resp.ok) {
              loaded[key] = await resp.json();
            } else {
              console.warn(`[Dashboard Data] Gagal memuat chunk privat '${key}': HTTP ${resp.status}`);
            }
          } catch (chunkErr) {
            console.warn(`[Dashboard Data] Error jaringan memuat chunk '${key}':`, chunkErr);
          } finally {
            done += 1;
            showStatus(`Memuat data dashboard terproteksi (${done}/${total})...`);
          }
        })
      );
      if (Object.keys(loaded).length > 0) {
        window.PRELOADED_DASHBOARD_DATA = Object.assign({}, window.PRELOADED_DASHBOARD_DATA || {}, loaded);
      }
      return Object.keys(loaded).length;
    };

    // Use local persistence so iOS Safari keeps session reliably across tabs/visits
    try {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    } catch (_) {}

    // Complete redirect sign-in gracefully when Safari falls back to signInWithRedirect
    try {
      await authMod.getRedirectResult(auth);
    } catch (redirErr) {
      hideStatus();
      showFriendlyAuthError(redirErr);
    }

    authMod.onAuthStateChanged(auth, async (user) => {
      if (!user) {
        clearSensitiveDashboardCache();
        hideDocControlBtn();
        hideStatus();
        lockGate();
        if (logoutBtn) logoutBtn.classList.add('hidden');
        if (lastRejectionState === 'spy') showSpyErr(lastRejectionStateMsg);
        else if (lastRejectionState === 'err') showErr(lastRejectionStateMsg);
        return;
      }

      // Fail-closed: keep dashboard locked & Document Control button hidden until backend confirms
      hideDocControlBtn();
      lockGate();
      hideErr();
      showStatus('Memverifikasi izin akses email...');

      try {
        if (!docApiBase) {
          throw new Error('URL server verifikasi (documentControlUrl) belum dikonfigurasi.');
        }
        const token = await user.getIdToken();
        const res = await fetch(`${docApiBase}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          const isLock = res.status === 429;
          const sub = isLock ? 'Terlalu banyak percobaan. Akses diblokir sementara.' : 'Akses ditolak. Email ini tidak terdaftar untuk membuka halaman ini.';
          lastRejectionState = 'spy';
          lastRejectionStateMsg = sub;
          hideStatus();
          showSpyErr(sub);
          await authMod.signOut(auth);
          return;
        }
        const profile = await res.json();
        lastRejectionState = null;
        lastRejectionStateMsg = '';
        // Only reveal Document Control & direct sheet buttons to verified owner email (server enforces 403 too)
        const verifiedEmail = String(profile.email || '').trim().toLowerCase();
        if (profile.can_access_doc_control === true && verifiedEmail === OWNER_EMAIL) {
          showDocControlBtn(profile);
        } else {
          hideDocControlBtn();
        }
        window.__TUNAS_AUTH_READY = true;
        if (loadedForUid !== user.uid) {
          showStatus('Memuat data dashboard terproteksi...');
          await loadProtectedDashboardChunks(token);
          loadedForUid = user.uid;
        }
        hideStatus();
        unlockGate();
        if (typeof window.__TUNAS_INIT_DASHBOARD_DATA === 'function') {
          setTimeout(() => {
            try { window.__TUNAS_INIT_DASHBOARD_DATA(); } catch (initErr) { console.error('Dashboard init error:', initErr); }
          }, 0);
        }
        if (logoutBtn) {
          logoutBtn.classList.remove('hidden');
          logoutBtn.title = `Keluar (${profile.email || user.email || 'User'})`;
          logoutBtn.onclick = () => {
            lastRejectionState = null;
            lastRejectionStateMsg = '';
            clearSensitiveDashboardCache();
            hideDocControlBtn();
            lockGate();
            authMod.signOut(auth);
          };
        }
      } catch (verifyErr) {
        const msg = 'Gagal memverifikasi izin akses ke server. Silakan coba lagi.';
        lastRejectionState = 'err';
        lastRejectionStateMsg = msg;
        hideStatus();
        showErr(msg);
        try { await authMod.signOut(auth); } catch (_) {}
      }
    });

    document.getElementById('gateForm').onsubmit = async (e) => {
      e.preventDefault();
      lastRejectionState = null;
        lastRejectionStateMsg = '';
      hideErr();
      showStatus('Memproses login...');
      try {
        await authMod.signInWithEmailAndPassword(
          auth,
          document.getElementById('gateEmail').value.trim(),
          document.getElementById('gatePw').value
        );
      } catch (err) {
        hideStatus();
        showFriendlyAuthError(err);
      }
    };

    document.getElementById('gateGoogleBtn').onclick = async () => {
      lastRejectionState = null;
        lastRejectionStateMsg = '';
      hideErr();
      showStatus('Membuka login Google...');
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      // On iPhone/iPad Safari, stay in the same single tab via first-party redirect (avoids jumping to old tabs)
      const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (isIos) {
        showStatus('Mengalihkan ke halaman login Google...');
        try {
          await authMod.signInWithRedirect(auth, provider);
          return;
        } catch (rErr) {
          hideStatus();
          showFriendlyAuthError(rErr);
          return;
        }
      }
      try {
        await authMod.signInWithPopup(auth, provider);
      } catch (err) {
        const code = (err && err.code) || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          showStatus('Mengalihkan ke halaman login Google...');
          try {
            await authMod.signInWithRedirect(auth, provider);
            return;
          } catch (rErr) {
            hideStatus();
            showFriendlyAuthError(rErr);
            return;
          }
        }
        hideStatus();
        showFriendlyAuthError(err);
      }
    };
  } catch (err) {
    hideStatus();
    showErr('Gagal memuat sistem login. Silakan refresh halaman.');
  }
})();
