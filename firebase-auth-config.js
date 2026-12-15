// Konfigurasi integrasi Document Control & Firebase Login Gate untuk dashboard_satrio_2026.
// Akses bersifat invite-only: auth-gate.js memverifikasi email ke server Document Control (/api/me)
// sehingga hanya email yang didaftarkan Administrator yang dapat membuka dashboard.
window.TUNAS_AUTH_CONFIG = {
  documentControlUrl: "https://tunas-bekasi-doccontrol.vercel.app/",

  // True = seluruh dashboard_satrio_2026 terkunci wajib Login + whitelist email server.
  authGateEnabled: true,

  firebase: {
    apiKey: "AIzaSyAoYcxMhMBXTS1_XE-ACjwyhgkqAWOT7vA",
    // First-party authDomain via vercel.json /__/auth/* proxy -> fixes iPhone Safari "missing initial state"
    authDomain: "dashboardsatrio2026.vercel.app",
    projectId: "tunas-bekasi-doccontrol",
    storageBucket: "tunas-bekasi-doccontrol.firebasestorage.app",
    messagingSenderId: "616241525874",
    appId: "1:616241525874:web:1c86a974d4cccf7336feeb",
  },
};
