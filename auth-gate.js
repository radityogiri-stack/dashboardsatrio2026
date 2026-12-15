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
  const hideDocControlBtn = () => {
    if (!docLink) return;
    docLink.classList.add('hidden');
    docLink.href = '#';
    docLink.onclick = (e) => { e.preventDefault(); };
  };
  const showDocControlBtn = () => {
    if (!docLink) return;
    if (cfg.documentControlUrl && cfg.documentControlUrl.trim()) {
      docLink.href = cfg.documentControlUrl.trim();
      docLink.target = '_blank';
      docLink.rel = 'noopener';
      docLink.onclick = null;
      docLink.classList.remove('hidden');
    } else {
      hideDocControlBtn();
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
  let lastRejectionMsg = '';

  const showErr = (msg) => {
    if (!errEl) return;
    errEl.textContent = msg;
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

  const formatAuthError = (err) => {
    const code = (err && err.code) || '';
    const msg = (err && err.message) || '';
    if (code === 'auth/popup-closed-by-user') {
      return 'Jendela login Google ditutup sebelum selesai. Silakan coba klik lagi.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Domain website belum diizinkan di Firebase Auth.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Koneksi terputus saat menghubungi Google Login. Silakan coba lagi.';
    }
    if (
      code === 'auth/operation-not-supported-in-this-environment' ||
      /missing initial state|sessionStorage/i.test(msg)
    ) {
      return 'Browser membatasi sesi login. Silakan buka tautan ini langsung di Safari atau Chrome utama (bukan browser di dalam aplikasi WhatsApp).';
    }
    return msg || 'Login gagal. Silakan coba lagi.';
  };

  try {
    const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js');
    const fbApp = appMod.initializeApp(fb);
    const auth = authMod.getAuth(fbApp);

    // Use local persistence so iOS Safari keeps session reliably across tabs/visits
    try {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    } catch (_) {}

    // Complete redirect sign-in gracefully when Safari falls back to signInWithRedirect
    try {
      await authMod.getRedirectResult(auth);
    } catch (redirErr) {
      hideStatus();
      showErr(formatAuthError(redirErr));
    }

    authMod.onAuthStateChanged(auth, async (user) => {
      if (!user) {
        hideDocControlBtn();
        hideStatus();
        lockGate();
        if (logoutBtn) logoutBtn.classList.add('hidden');
        if (lastRejectionMsg) showErr(lastRejectionMsg);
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
          const detail = payload.detail || `Akses ditolak: email '${user.email || ''}' belum didaftarkan oleh Administrator.`;
          lastRejectionMsg = detail;
          hideStatus();
          showErr(detail);
          await authMod.signOut(auth);
          return;
        }
        const profile = await res.json();
        lastRejectionMsg = '';
        hideStatus();
        // Only reveal Document Control button to verified owner email (server enforces 403 too)
        const verifiedEmail = String(profile.email || '').trim().toLowerCase();
        if (profile.can_access_doc_control === true && verifiedEmail === OWNER_EMAIL) {
          showDocControlBtn();
        } else {
          hideDocControlBtn();
        }
        unlockGate();
        if (logoutBtn) {
          logoutBtn.classList.remove('hidden');
          logoutBtn.title = `Keluar (${profile.email || user.email || 'User'})`;
          logoutBtn.onclick = () => {
            lastRejectionMsg = '';
            hideDocControlBtn();
            lockGate();
            authMod.signOut(auth);
          };
        }
      } catch (verifyErr) {
        const msg = verifyErr && verifyErr.message
          ? `Gagal memverifikasi akses: ${verifyErr.message}`
          : 'Gagal memverifikasi izin akses ke server.';
        lastRejectionMsg = msg;
        hideStatus();
        showErr(msg);
        try { await authMod.signOut(auth); } catch (_) {}
      }
    });

    document.getElementById('gateForm').onsubmit = async (e) => {
      e.preventDefault();
      lastRejectionMsg = '';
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
        showErr(formatAuthError(err));
      }
    };

    document.getElementById('gateGoogleBtn').onclick = async () => {
      lastRejectionMsg = '';
      hideErr();
      showStatus('Membuka login Google...');
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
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
            showErr(formatAuthError(rErr));
            return;
          }
        }
        hideStatus();
        showErr(formatAuthError(err));
      }
    };
  } catch (err) {
    hideStatus();
    showErr('Gagal memuat Firebase Auth: ' + err.message);
  }
})();
