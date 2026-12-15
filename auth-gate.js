// Tautan Document Control & Opt-in Firebase Login Gate untuk dashboard_satrio_2026.
// Tidak mengubah fitur/data menu dashboard mana pun.
(async () => {
  const cfg = window.TUNAS_AUTH_CONFIG || {};

  // 1. Setup tombol tautan Document Control
  const docLink = document.getElementById('btnDocControlLink');
  if (docLink) {
    if (cfg.documentControlUrl && cfg.documentControlUrl.trim()) {
      docLink.href = cfg.documentControlUrl.trim();
      docLink.target = '_blank';
      docLink.rel = 'noopener';
    } else {
      docLink.href = '#';
      docLink.onclick = (e) => {
        e.preventDefault();
        if (typeof showToast === 'function') {
          showToast('Isi documentControlUrl di firebase-auth-config.js setelah deploy Document Control.', 'info');
        } else {
          alert('Isi documentControlUrl di firebase-auth-config.js setelah deploy aplikasi Document Control.');
        }
      };
    }
  }

  // 2. Hanya kunci seluruh dashboard jika authGateEnabled === true & config lengkap
  const fb = cfg.firebase || {};
  if (!cfg.authGateEnabled || !fb.apiKey || !fb.projectId) {
    return;
  }

  // Buat overlay login yang menutupi seluruh layar sampai user berhasil login
  const overlay = document.createElement('div');
  overlay.id = 'tunasAuthGateOverlay';
  overlay.className = 'fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950';
  overlay.innerHTML = `
    <div class="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
      <div class="bg-slate-900 p-6 text-white">
        <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-600/30 border border-red-400/40 text-red-100 text-[10px] font-bold uppercase tracking-wider mb-2">
          Akses Terproteksi &bull; Khusus Undangan
        </div>
        <h2 class="text-xl font-black">Tunas Toyota Bekasi Dashboard</h2>
        <p class="text-xs text-slate-300 mt-1">Hanya email yang sudah didaftarkan oleh Administrator yang dapat masuk.</p>
      </div>
      <div class="p-6 space-y-4">
        <div id="gateErr" class="hidden p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold"></div>
        <div id="gateStatus" class="hidden p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">Memverifikasi izin akses email...</div>
        <form id="gateForm" class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <input id="gateEmail" type="email" required autocomplete="email" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900" placeholder="nama@perusahaan.com" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input id="gatePw" type="password" required minlength="6" autocomplete="current-password" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900" />
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition">Masuk</button>
        </form>
        <div class="relative flex items-center py-1"><div class="flex-grow border-t border-slate-200"></div><span class="px-3 text-[11px] font-bold text-slate-400 uppercase">atau</span><div class="flex-grow border-t border-slate-200"></div></div>
        <button id="gateGoogleBtn" type="button" class="w-full py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-bold transition">Masuk dengan Google</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  const errEl = document.getElementById('gateErr');
  const statusEl = document.getElementById('gateStatus');
  const logoutBtn = document.getElementById('btnDashboardLogout');
  const docApiBase = (cfg.documentControlUrl || '').trim().replace(/\/+$/, '');
  let lastRejectionMsg = '';

  try {
    const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js');
    const fbApp = appMod.initializeApp(fb);
    const auth = authMod.getAuth(fbApp);

    authMod.onAuthStateChanged(auth, async (user) => {
      if (!user) {
        statusEl.classList.add('hidden');
        overlay.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (logoutBtn) logoutBtn.classList.add('hidden');
        if (lastRejectionMsg) {
          errEl.textContent = lastRejectionMsg;
          errEl.classList.remove('hidden');
        }
        return;
      }

      // Fail-closed: keep dashboard locked until backend confirms email is allowlisted
      overlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      errEl.classList.add('hidden');
      statusEl.classList.remove('hidden');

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
          statusEl.classList.add('hidden');
          errEl.textContent = detail;
          errEl.classList.remove('hidden');
          await authMod.signOut(auth);
          return;
        }
        const profile = await res.json();
        lastRejectionMsg = '';
        statusEl.classList.add('hidden');
        overlay.classList.add('hidden');
        document.body.style.overflow = '';
        if (logoutBtn) {
          logoutBtn.classList.remove('hidden');
          logoutBtn.title = `Keluar (${profile.email || user.email || 'User'})`;
          logoutBtn.onclick = () => {
            lastRejectionMsg = '';
            authMod.signOut(auth);
          };
        }
      } catch (verifyErr) {
        const msg = verifyErr && verifyErr.message
          ? `Gagal memverifikasi akses: ${verifyErr.message}`
          : 'Gagal memverifikasi izin akses ke server.';
        lastRejectionMsg = msg;
        statusEl.classList.add('hidden');
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
        try { await authMod.signOut(auth); } catch (_) {}
      }
    });

    document.getElementById('gateForm').onsubmit = async (e) => {
      e.preventDefault();
      lastRejectionMsg = '';
      errEl.classList.add('hidden');
      try {
        await authMod.signInWithEmailAndPassword(
          auth,
          document.getElementById('gateEmail').value.trim(),
          document.getElementById('gatePw').value
        );
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    };

    document.getElementById('gateGoogleBtn').onclick = async () => {
      lastRejectionMsg = '';
      errEl.classList.add('hidden');
      try {
        await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    };
  } catch (err) {
    errEl.textContent = 'Gagal memuat Firebase Auth: ' + err.message;
    errEl.classList.remove('hidden');
  }
})();
