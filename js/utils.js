/* ==========================================================================
   utils.js — Fungsi bantu: DOM, format, validasi, penyimpanan (localStorage),
   notifikasi toast, dan modal yang aksesibel.
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   DOM helper singkat
   -------------------------------------------------------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Escape teks sebelum dimasukkan ke innerHTML (mencegah HTML injection) */
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

/** Promise yang selesai setelah ms milidetik */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Simulasi panggilan API: jeda acak 800–1500 ms (sesuai panduan tugas) */
const fakeApi = (min = 800, max = 1500) => delay(min + Math.random() * (max - min));

/** String angka acak sepanjang n digit */
const randomDigits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

/** Kode alfanumerik acak (tanpa karakter yang mirip seperti O/0, I/1) */
const randomCode = (n) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

/** Kelompokkan string per n karakter: "3901012345" -> "3901 0123 45" */
const groupBy = (str, n = 4) => String(str).replace(new RegExp(`(.{${n}})(?=.)`, 'g'), '$1 ');

/* --------------------------------------------------------------------------
   Format angka & tanggal (locale Indonesia)
   -------------------------------------------------------------------------- */
const Fmt = {
  rp: (n) => `Rp${Math.round(Number(n) || 0).toLocaleString('id-ID')}`,
  num: (n) => Math.round(Number(n) || 0).toLocaleString('id-ID'),
  date: (d) => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
  dateShort: (d) => new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  time: (d) => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  dateTime: (d) => `${Fmt.dateShort(d)}, ${Fmt.time(d)}`,
  /** Selisih hari antara tanggal ISO dan hari ini (negatif = sudah lewat) */
  daysFromToday: (iso) => {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const d = new Date(iso); d.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 86400000);
  },
};

/* --------------------------------------------------------------------------
   Validasi input (mengembalikan pesan error, atau '' bila valid)
   -------------------------------------------------------------------------- */
const Validate = {
  billId(cat, raw) {
    const v = raw.trim();
    const c = DATA.categories[cat];
    if (!v) return `${c.idLabel} wajib diisi.`;
    if (c.alnum) {
      if (!/^[A-Za-z0-9]+$/.test(v)) return 'Hanya boleh berisi huruf dan angka (tanpa spasi/simbol).';
    } else if (!/^\d+$/.test(v)) {
      return 'Hanya boleh berisi angka.';
    }
    if (v.length < 8) return `Minimal 8 karakter (saat ini ${v.length}).`;
    if (v.length > 12) return `Maksimal 12 karakter (saat ini ${v.length}).`;
    return '';
  },
  nim(raw) {
    const v = raw.trim();
    if (!v) return 'NIM wajib diisi.';
    if (!/^\d+$/.test(v)) return 'NIM hanya boleh berisi angka.';
    if (v.length !== 12) return `NIM harus 12 digit (saat ini ${v.length}).`;
    return '';
  },
  billCode(raw) {
    const v = raw.trim();
    if (!v) return 'Kode tagihan wajib diisi.';
    if (!/^\d+$/.test(v)) return 'Kode tagihan hanya boleh berisi angka.';
    if (v.length !== 15) return `Kode tagihan harus 15 digit (saat ini ${v.length}).`;
    return '';
  },
  phone(raw) {
    const v = raw.trim();
    if (!v) return 'Nomor HP wajib diisi.';
    if (!/^\d+$/.test(v)) return 'Nomor HP hanya boleh berisi angka.';
    if (!v.startsWith('08')) return 'Nomor HP harus diawali 08.';
    if (v.length < 10) return `Nomor HP minimal 10 digit (saat ini ${v.length}).`;
    if (v.length > 13) return 'Nomor HP maksimal 13 digit.';
    if (!detectProvider(v)) return 'Prefix nomor tidak dikenali oleh provider mana pun.';
    return '';
  },
  email(raw) {
    const v = raw.trim();
    if (!v) return 'Email wajib diisi.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Format email tidak valid.';
    return '';
  },
};

/** Cari provider berdasarkan 4 digit pertama nomor HP */
function detectProvider(phone) {
  const prefix = String(phone).slice(0, 4);
  if (prefix.length < 4) return null;
  return DATA.providers.find((p) => p.prefixes.includes(prefix)) || null;
}

/**
 * Tampilkan / hapus pesan error pada sebuah input.
 * Konvensi: elemen error memiliki id `${input.id}-error`.
 */
function setFieldError(input, message) {
  const errEl = document.getElementById(`${input.id}-error`);
  const hasError = Boolean(message);
  input.classList.toggle('is-invalid', hasError);
  input.classList.toggle('is-valid', !hasError && input.value.trim() !== '');
  input.setAttribute('aria-invalid', String(hasError));
  if (errEl) {
    errEl.innerHTML = hasError ? `<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${esc(message)}` : '';
    errEl.hidden = !hasError;
  }
}

/**
 * Pasang validasi real-time: error baru tampil setelah input disentuh
 * (blur pertama) agar pengguna tidak "dimarahi" saat baru mulai mengetik.
 */
function liveValidate(input, validator) {
  let touched = false;
  input.addEventListener('blur', () => {
    if (input.value.trim() !== '') touched = true;
    if (touched) setFieldError(input, validator(input.value));
  });
  input.addEventListener('input', () => {
    if (touched || input.classList.contains('is-invalid')) setFieldError(input, validator(input.value));
    else input.classList.toggle('is-valid', !validator(input.value));
  });
  return { reset() { touched = false; setFieldError(input, ''); input.classList.remove('is-valid'); } };
}

/** Ubah tombol ke mode loading (spinner) dan kembalikan saat selesai */
function setButtonLoading(btn, loading, text = 'Memproses...') {
  if (loading) {
    btn.dataset.label = btn.innerHTML;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = `<span class="spinner spinner--sm" aria-hidden="true"></span> ${esc(text)}`;
  } else {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
  }
}

/** Salin teks ke clipboard dengan fallback untuk browser lama / file:// */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  Toast.show('Berhasil disalin ke clipboard', 'success');
}

/* --------------------------------------------------------------------------
   Store — state aplikasi yang dipersist ke localStorage
   -------------------------------------------------------------------------- */
const Store = (() => {
  const KEY = 'lunasin.v1';
  const listeners = new Set();

  const defaults = () => ({
    transactions: [],   // riwayat transaksi (terbaru di depan)
    paid: [],           // kunci tagihan yang sudah dibayar, mis. "pln:123456789012"
    balance: 750000,    // saldo simulasi
    user: null,         // profil hasil "fake login"
    theme: null,        // 'light' | 'dark' | null (ikut sistem)
    hideBalance: false,
  });

  const load = () => {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? { ...defaults(), ...JSON.parse(raw) } : defaults();
    } catch (err) {
      console.warn('Gagal membaca localStorage, memakai data default.', err);
      return defaults();
    }
  };

  let state = load();

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { console.warn('Gagal menyimpan ke localStorage', err); }
  };
  const emit = () => listeners.forEach((fn) => fn(state));

  return {
    get: () => state,
    set(patch) { Object.assign(state, patch); save(); emit(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    addTransaction(tx) { state.transactions.unshift(tx); save(); emit(); },
    isPaid: (key) => state.paid.includes(key),
    markPaid(keys) {
      keys.forEach((k) => { if (!state.paid.includes(k)) state.paid.push(k); });
      save();
    },
    clearHistory() { state.transactions = []; save(); emit(); },
    /** Reset seluruh data demo (status lunas, riwayat, saldo) tapi pertahankan tema */
    reset() { const { theme } = state; state = { ...defaults(), theme }; save(); emit(); },
  };
})();

/* --------------------------------------------------------------------------
   Toast notification (dibuat sendiri, tanpa library)
   -------------------------------------------------------------------------- */
const Toast = (() => {
  const ICONS = {
    success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info', warning: 'fa-triangle-exclamation',
  };
  const TITLES = { success: 'Berhasil', error: 'Gagal', info: 'Info', warning: 'Perhatian' };

  function show(message, type = 'info', title = TITLES[type], timeout = 4000) {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <i class="fa-solid ${ICONS[type]} toast__icon" aria-hidden="true"></i>
      <div class="toast__body"><p class="toast__title">${esc(title)}</p><p class="toast__msg">${esc(message)}</p></div>
      <button class="toast__close" type="button" aria-label="Tutup notifikasi"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      <span class="toast__bar" style="animation-duration:${timeout}ms"></span>`;
    const dismiss = () => {
      el.classList.add('is-leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 400); // cadangan jika animasi dimatikan
    };
    el.querySelector('.toast__close').addEventListener('click', dismiss);
    root.appendChild(el);
    // Batasi maksimal 4 toast di layar
    while (root.children.length > 4) root.firstElementChild.remove();
    setTimeout(dismiss, timeout);
  }
  return { show };
})();

/* --------------------------------------------------------------------------
   Modal — dialog aksesibel: role="dialog", focus trap, tutup dengan Esc,
   fokus dikembalikan ke elemen pemicu saat ditutup.
   -------------------------------------------------------------------------- */
const Modal = (() => {
  let lastFocus = null;
  let onCloseCb = null;
  let dismissible = true;
  let isOpen = false;

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';

  function onKey(e) {
    if (!isOpen) return;
    if (e.key === 'Escape' && dismissible) { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const dialog = $('#modal-root .modal');
      const items = $$(FOCUSABLE, dialog).filter((el) => el.offsetParent !== null);
      if (!items.length) { e.preventDefault(); dialog.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  /**
   * Buka modal.
   * @param {object} o  { title, body, footer, size: 'sm'|'md'|'lg', onClose, dismissible }
   */
  function open(o) {
    const root = $('#modal-root');
    if (!isOpen) lastFocus = document.activeElement;
    onCloseCb = o.onClose || null;
    dismissible = o.dismissible !== false;
    root.innerHTML = `
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal modal--${o.size || 'md'}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        <header class="modal__header">
          <h2 class="modal__title" id="modal-title"></h2>
          <button type="button" class="icon-btn modal__x" data-modal-close aria-label="Tutup dialog">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </header>
        <div class="modal__body" id="modal-body"></div>
        <footer class="modal__footer" id="modal-footer"></footer>
      </div>`;
    root.hidden = false;
    isOpen = true;
    document.body.classList.add('no-scroll');
    root.querySelectorAll('[data-modal-close]').forEach((el) => el.addEventListener('click', () => { if (dismissible) close(); }));
    update(o);
    requestAnimationFrame(() => {
      root.classList.add('is-open');
      const target = $('[autofocus]', root) || $('.modal', root);
      target.focus();
    });
  }

  /** Ganti isi modal yang sedang terbuka (dipakai untuk alur multi-langkah) */
  function update({ title, body, footer, dismissible: d }) {
    const root = $('#modal-root');
    if (title !== undefined) $('#modal-title', root).innerHTML = title;
    if (body !== undefined) {
      const b = $('#modal-body', root);
      b.innerHTML = body;
      b.scrollTop = 0;
    }
    if (footer !== undefined) {
      const f = $('#modal-footer', root);
      f.innerHTML = footer;
      f.hidden = !footer;
    }
    if (d !== undefined) {
      dismissible = d;
      $$('.modal__x', root).forEach((x) => { x.hidden = !d; });
    }
  }

  function close() {
    if (!isOpen) return;
    const root = $('#modal-root');
    isOpen = false;
    root.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
    const cb = onCloseCb;
    onCloseCb = null;
    setTimeout(() => { if (!isOpen) { root.innerHTML = ''; root.hidden = true; } }, 200);
    if (cb) cb();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  /** Dialog konfirmasi sederhana yang mengembalikan Promise<boolean> */
  function confirm({ title, message, confirmText = 'Ya, lanjutkan', cancelText = 'Batal', danger = false, icon = 'fa-circle-question' }) {
    return new Promise((resolve) => {
      let answered = false;
      const answer = (val) => { if (answered) return; answered = true; resolve(val); };
      open({
        title,
        size: 'sm',
        body: `<div class="confirm">
                 <span class="confirm__icon ${danger ? 'is-danger' : ''}" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
                 <p>${message}</p>
               </div>`,
        footer: `<button type="button" class="btn btn--ghost" id="confirm-no">${esc(cancelText)}</button>
                 <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" id="confirm-yes" autofocus>${esc(confirmText)}</button>`,
        onClose: () => answer(false),
      });
      $('#confirm-no').addEventListener('click', () => close());
      $('#confirm-yes').addEventListener('click', () => { answer(true); close(); });
    });
  }

  document.addEventListener('keydown', onKey);
  return { open, update, close, confirm, isOpen: () => isOpen };
})();

/* --------------------------------------------------------------------------
   Tabs aksesibel: navigasi panah kiri/kanan, Home/End (pola WAI-ARIA)
   -------------------------------------------------------------------------- */
function enableTabKeyboard(tablist, onSelect) {
  tablist.addEventListener('keydown', (e) => {
    const tabs = $$('[role="tab"]', tablist);
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
    else if (e.key === 'Home') next = tabs[0];
    else if (e.key === 'End') next = tabs[tabs.length - 1];
    if (next) { e.preventDefault(); next.focus(); onSelect(next); }
  });
}

/** Tandai tab aktif + atur roving tabindex */
function selectTab(tablist, activeTab) {
  $$('[role="tab"]', tablist).forEach((t) => {
    const on = t === activeTab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    t.classList.toggle('is-active', on);
  });
}

/** Markup empty state yang dipakai berulang */
function emptyState({ icon, title, text, action = '' }) {
  return `<div class="empty-state">
            <span class="empty-state__icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
            <p class="empty-state__title">${title}</p>
            <p class="empty-state__text">${text}</p>
            ${action}
          </div>`;
}

/** Markup daftar key–value (<dl>) */
function kvList(rows, extraClass = '') {
  return `<dl class="kv ${extraClass}">${rows.map(([k, v]) => `<div class="kv__row"><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

/** Badge ikon kategori */
function catIcon(catKey, size = '') {
  const c = DATA.categories[catKey] || { icon: 'fa-receipt', color: '#0d9488' };
  return `<span class="cat-icon ${size}" style="--c:${c.color}" aria-hidden="true"><i class="fa-solid ${c.icon}"></i></span>`;
}
