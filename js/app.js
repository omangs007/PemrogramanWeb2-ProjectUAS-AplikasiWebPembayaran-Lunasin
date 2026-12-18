/* ==========================================================================
   app.js — Titik masuk aplikasi: router SPA (hash), tema gelap/terang,
   Beranda (dashboard), Profil (fake login), dan Bantuan (FAQ).
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   Tema gelap / terang
   -------------------------------------------------------------------------- */
const Theme = (() => {
  const current = () => document.documentElement.dataset.theme;

  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    $('meta[name="theme-color"]').setAttribute('content', theme === 'dark' ? '#0a1413' : '#0d8a79');
    const dark = theme === 'dark';
    const btn = $('#theme-toggle');
    btn.setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
    btn.innerHTML = `<i class="fa-solid ${dark ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i>`;
    const sw = $('#theme-switch');
    if (sw) sw.setAttribute('aria-checked', String(dark));
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    Store.set({ theme: next });
    apply(next);
    if (Router.current() === 'riwayat') HistoryView.render(); // warna grafik ikut tema
  }

  function init() {
    const saved = Store.get().theme;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    apply(saved || (prefersDark ? 'dark' : 'light'));
    $('#theme-toggle').addEventListener('click', toggle);
  }
  return { init, toggle, current };
})();

/* --------------------------------------------------------------------------
   Beranda / Dashboard
   -------------------------------------------------------------------------- */
const Dashboard = (() => {
  let promoIndex = 0;
  let promoTimer = null;

  function init() {
    $('#toggle-balance').addEventListener('click', () => {
      Store.set({ hideBalance: !Store.get().hideBalance });
      render();
    });
    $('#btn-topup').addEventListener('click', openTopUp);
    renderPromos();
    renderDemoData();
    $('#recent-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tx]');
      if (!btn) return;
      const tx = Store.get().transactions.find((x) => x.id === btn.dataset.tx);
      if (tx) Receipt.show(tx);
    });
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 18) return 'Selamat sore';
    return 'Selamat malam';
  }

  function render() {
    const s = Store.get();
    const name = s.user ? s.user.name.split(' ')[0] : 'Tamu';
    $('#greeting').textContent = greeting();
    $('#greet-name').textContent = name;

    // Saldo
    const hidden = s.hideBalance;
    $('#balance-amount').textContent = hidden ? 'Rp •••••••' : Fmt.rp(s.balance);
    const tb = $('#toggle-balance');
    tb.setAttribute('aria-pressed', String(hidden));
    tb.setAttribute('aria-label', hidden ? 'Tampilkan saldo' : 'Sembunyikan saldo');
    tb.innerHTML = `<i class="fa-regular ${hidden ? 'fa-eye' : 'fa-eye-slash'}" aria-hidden="true"></i>`;

    // Statistik bulan ini
    const now = new Date();
    const month = s.transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    $('#stat-month').textContent = Fmt.rp(month.reduce((a, t) => a + t.total, 0));
    $('#stat-count').textContent = `${month.length} transaksi`;
    $('#stat-paid').textContent = `${s.paid.length} tagihan`;

    // Transaksi terakhir
    const recent = s.transactions.slice(0, 5);
    $('#recent-list').innerHTML = recent.length
      ? recent.map((tx) => `
          <li>
            <button type="button" class="recent" data-tx="${tx.id}">
              ${catIcon(tx.category)}
              <span class="recent__text"><span class="recent__title">${esc(tx.title)}</span>
                <span class="muted small">${Fmt.dateTime(tx.date)} · ${esc(tx.methodLabel)}</span></span>
              <span class="recent__amount">-${Fmt.rp(tx.total)}</span>
            </button>
          </li>`).join('')
      : `<li>${emptyState({ icon: 'fa-receipt', title: 'Belum ada transaksi', text: 'Yuk mulai bayar tagihan pertamamu!' })}</li>`;
  }

  /* ---- Carousel promo (auto-slide, bisa dijeda, dukung keyboard) ---- */
  function renderPromos() {
    const track = $('#promo-track');
    track.innerHTML = DATA.promos.map((p, i) => `
      <div class="promo__slide promo__slide--${p.tone}" role="group" aria-roledescription="slide" aria-label="${i + 1} dari ${DATA.promos.length}" ${i ? 'aria-hidden="true"' : ''}>
        <div class="promo__text">
          <span class="promo__tag">Promo</span>
          <h3 class="promo__title">${esc(p.title)}</h3>
          <p class="promo__desc">${esc(p.text)}</p>
          <a class="btn btn--light btn--sm" href="${p.href}" ${i ? 'tabindex="-1"' : ''}>${esc(p.cta)} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
        </div>
        <span class="promo__art" aria-hidden="true"><i class="fa-solid ${p.icon}"></i></span>
      </div>`).join('');
    $('#promo-dots').innerHTML = DATA.promos.map((p, i) =>
      `<button type="button" class="promo__dot" aria-label="Tampilkan promo ${i + 1}" data-i="${i}"></button>`).join('');
    $$('.promo__dot').forEach((d) => d.addEventListener('click', () => goPromo(Number(d.dataset.i))));
    $('#promo-prev').addEventListener('click', () => goPromo(promoIndex - 1));
    $('#promo-next').addEventListener('click', () => goPromo(promoIndex + 1));

    const promo = $('#promo');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = () => { if (!reduce) { clearInterval(promoTimer); promoTimer = setInterval(() => goPromo(promoIndex + 1), 5000); } };
    const stop = () => clearInterval(promoTimer);
    promo.addEventListener('mouseenter', stop);
    promo.addEventListener('mouseleave', start);
    promo.addEventListener('focusin', stop);
    promo.addEventListener('focusout', start);

    // Swipe di layar sentuh
    let x0 = null;
    promo.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; stop(); }, { passive: true });
    promo.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) goPromo(promoIndex + (dx < 0 ? 1 : -1));
      x0 = null; start();
    });
    goPromo(0);
    start();
  }

  function goPromo(i) {
    const n = DATA.promos.length;
    promoIndex = (i + n) % n;
    $('#promo-track').style.transform = `translateX(-${promoIndex * 100}%)`;
    $$('.promo__slide').forEach((s, idx) => {
      const on = idx === promoIndex;
      s.setAttribute('aria-hidden', String(!on));
      $$('a', s).forEach((a) => { a.tabIndex = on ? 0 : -1; });
    });
    $$('.promo__dot').forEach((d, idx) => {
      d.classList.toggle('is-active', idx === promoIndex);
      d.setAttribute('aria-current', idx === promoIndex ? 'true' : 'false');
    });
  }

  /** Kartu "Data Uji Coba" — memudahkan dosen/penguji mencoba aplikasi */
  function renderDemoData() {
    const group = (title, href, items) => `
      <div class="demo-group">
        <p class="demo-group__title">${title}</p>
        <div class="demo-group__items">${items.map((v) => `<a class="chip chip--sm" href="${href}"><span class="mono">${v}</span></a>`).join('')}</div>
      </div>`;
    $('#demo-data').innerHTML =
      group('PLN', '#tagihan/pln', Object.keys(DATA.bills.pln).slice(0, 3)) +
      group('PDAM', '#tagihan/pdam', Object.keys(DATA.bills.pdam)) +
      group('Internet', '#tagihan/internet', Object.keys(DATA.bills.internet)) +
      group('Seminar', '#tagihan/seminar', Object.keys(DATA.bills.seminar)) +
      group('NIM', '#spp', Object.keys(DATA.spp)) +
      group('Nomor HP', '#pulsa', ['081234567890', '085712345678', '089612345678']);
  }

  /* ---- Isi saldo (simulasi) ---- */
  function openTopUp() {
    const options = [50000, 100000, 250000, 500000, 1000000];
    Modal.open({
      title: 'Isi Saldo Lunasin',
      size: 'sm',
      body: `
        <form id="topup-form" novalidate>
          <p class="muted">Saldo saat ini <b>${Fmt.rp(Store.get().balance)}</b></p>
          <div class="nominal-grid nominal-grid--sm" role="group" aria-label="Pilih nominal">
            ${options.map((n) => `<button type="button" class="nominal" data-n="${n}" aria-pressed="false"><span class="nominal__value">${Fmt.rp(n)}</span></button>`).join('')}
          </div>
          <div class="field">
            <label for="topup-input">Atau masukkan nominal</label>
            <div class="input-wrap"><span class="input-prefix">Rp</span><input id="topup-input" class="input input--prefix" inputmode="numeric" autocomplete="off" placeholder="Min 10.000 · Maks 5.000.000" aria-describedby="topup-input-error"></div>
            <p class="field-error" id="topup-input-error" hidden></p>
          </div>
        </form>`,
      footer: `<button type="button" class="btn btn--ghost" data-modal-close-btn>Batal</button>
               <button type="submit" form="topup-form" class="btn btn--primary" id="topup-submit"><i class="fa-solid fa-plus" aria-hidden="true"></i> Isi Saldo</button>`,
    });
    const input = $('#topup-input');
    const validate = (digits) => {
      const n = Number(digits);
      if (!digits) return 'Pilih atau masukkan nominal.';
      if (n < 10000) return 'Minimal Rp10.000.';
      if (n > 5000000) return 'Maksimal Rp5.000.000.';
      return '';
    };
    $$('#topup-form .nominal').forEach((b) => b.addEventListener('click', () => {
      input.value = Number(b.dataset.n).toLocaleString('id-ID');
      $$('#topup-form .nominal').forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      setFieldError(input, '');
    }));
    input.addEventListener('input', () => {
      const d = input.value.replace(/\D/g, '');
      input.value = d ? Number(d).toLocaleString('id-ID') : '';
      $$('#topup-form .nominal').forEach((x) => { x.classList.toggle('is-active', Number(x.dataset.n) === Number(d)); });
      if (input.classList.contains('is-invalid')) setFieldError(input, validate(d));
    });
    $('[data-modal-close-btn]').addEventListener('click', () => Modal.close());
    $('#topup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const digits = input.value.replace(/\D/g, '');
      const err = validate(digits);
      setFieldError(input, err);
      if (err) { Toast.show(err, 'error'); return; }
      const btn = $('#topup-submit');
      setButtonLoading(btn, true, 'Memproses...');
      await fakeApi();
      Store.set({ balance: Store.get().balance + Number(digits) });
      Modal.close();
      Toast.show(`Saldo bertambah ${Fmt.rp(Number(digits))}.`, 'success', 'Isi saldo berhasil');
    });
  }

  return { init, render };
})();

/* --------------------------------------------------------------------------
   Profil (fake login) + pengaturan
   -------------------------------------------------------------------------- */
const ProfileView = (() => {
  function init() {
    $('#theme-switch').addEventListener('click', Theme.toggle);
    $('#btn-reset').addEventListener('click', async () => {
      const ok = await Modal.confirm({
        title: 'Reset data demo?',
        message: 'Riwayat transaksi, status lunas tagihan, dan saldo akan dikembalikan ke kondisi awal, dan Anda akan keluar dari akun.',
        confirmText: 'Reset sekarang', danger: true, icon: 'fa-rotate-left',
      });
      if (!ok) return;
      Store.reset();
      BillsView.refresh();
      SppView.refresh();
      render();
      Toast.show('Data demo berhasil direset.', 'success');
    });
  }

  function render() {
    const { user, transactions, paid } = Store.get();
    const root = $('#profile-content');
    if (!user) {
      root.innerHTML = `
        <section class="card auth-card">
          <div class="auth-card__intro">
            <span class="auth-card__icon" aria-hidden="true"><i class="fa-solid fa-user-shield"></i></span>
            <h2 class="card__title">Masuk ke Lunasin</h2>
            <p class="muted">Login simulasi — gunakan nama &amp; email apa saja. Data hanya disimpan di browser ini.</p>
          </div>
          <form id="login-form" class="stack" novalidate>
            <div class="field">
              <label for="login-name">Nama lengkap</label>
              <input id="login-name" class="input" autocomplete="name" placeholder="Contoh: Abdul Rachman" aria-describedby="login-name-error" required>
              <p class="field-error" id="login-name-error" hidden></p>
            </div>
            <div class="field">
              <label for="login-email">Email</label>
              <input id="login-email" type="email" class="input" autocomplete="email" placeholder="nama@email.com" aria-describedby="login-email-error" required>
              <p class="field-error" id="login-email-error" hidden></p>
            </div>
            <div class="field">
              <label for="login-pass">Kata sandi</label>
              <div class="input-wrap">
                <input id="login-pass" type="password" class="input" autocomplete="current-password" placeholder="Minimal 6 karakter" aria-describedby="login-pass-error" required>
                <button type="button" class="input-action" id="toggle-pass" aria-label="Tampilkan kata sandi"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>
              </div>
              <p class="field-error" id="login-pass-error" hidden></p>
            </div>
            <button type="submit" class="btn btn--primary btn--block btn--lg" id="login-submit"><i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Masuk</button>
          </form>
        </section>`;
      const name = $('#login-name');
      const email = $('#login-email');
      const pass = $('#login-pass');
      const vName = (v) => (v.trim().length < 3 ? 'Nama minimal 3 karakter.' : '');
      const vPass = (v) => (v.length < 6 ? 'Kata sandi minimal 6 karakter.' : '');
      liveValidate(name, vName);
      liveValidate(email, Validate.email);
      liveValidate(pass, vPass);
      $('#toggle-pass').addEventListener('click', (e) => {
        const show = pass.type === 'password';
        pass.type = show ? 'text' : 'password';
        e.currentTarget.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
        e.currentTarget.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
      });
      $('#login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errs = [[name, vName(name.value)], [email, Validate.email(email.value)], [pass, vPass(pass.value)]];
        errs.forEach(([el, m]) => setFieldError(el, m));
        const firstBad = errs.find(([, m]) => m);
        if (firstBad) { firstBad[0].focus(); Toast.show('Periksa kembali data login Anda.', 'error'); return; }
        setButtonLoading($('#login-submit'), true, 'Masuk...');
        await fakeApi();
        Store.set({ user: { name: name.value.trim(), email: email.value.trim(), since: new Date().toISOString() } });
        render();
        Toast.show(`Selamat datang, ${name.value.trim().split(' ')[0]}!`, 'success');
      });
    } else {
      const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      const total = transactions.reduce((a, t) => a + t.total, 0);
      root.innerHTML = `
        <section class="card profile-card">
          <span class="avatar avatar--xl" aria-hidden="true">${esc(initials)}</span>
          <div class="profile-card__info">
            <h2 class="profile-card__name">${esc(user.name)}</h2>
            <p class="muted">${esc(user.email)}</p>
            <p class="small muted">Member sejak ${Fmt.date(user.since)}</p>
          </div>
          <button type="button" class="btn btn--ghost" id="btn-logout"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Keluar</button>
        </section>
        <div class="stat-grid stat-grid--3">
          <article class="stat stat--teal"><span class="stat__icon" aria-hidden="true"><i class="fa-solid fa-wallet"></i></span><p class="stat__label">Saldo</p><p class="stat__value">${Fmt.rp(Store.get().balance)}</p></article>
          <article class="stat stat--indigo"><span class="stat__icon" aria-hidden="true"><i class="fa-solid fa-receipt"></i></span><p class="stat__label">Transaksi</p><p class="stat__value">${transactions.length}</p></article>
          <article class="stat stat--amber"><span class="stat__icon" aria-hidden="true"><i class="fa-solid fa-sack-dollar"></i></span><p class="stat__label">Total bayar</p><p class="stat__value">${Fmt.rp(total)}</p></article>
        </div>`;
      $('#btn-logout').addEventListener('click', async () => {
        const ok = await Modal.confirm({ title: 'Keluar dari akun?', message: 'Riwayat transaksi tetap tersimpan di perangkat ini.', confirmText: 'Keluar', icon: 'fa-right-from-bracket' });
        if (!ok) return;
        Store.set({ user: null });
        render();
        Toast.show('Anda telah keluar.', 'info');
      });
    }
    $('#theme-switch').setAttribute('aria-checked', String(Theme.current() === 'dark'));
  }

  return { init, render };
})();

/* --------------------------------------------------------------------------
   Bantuan / FAQ
   -------------------------------------------------------------------------- */
const HelpView = {
  init() {
    $('#faq-list').innerHTML = DATA.faqs.map((f, i) => `
      <details class="faq" ${i === 0 ? 'open' : ''}>
        <summary>${esc(f.q)}<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>
        <p>${esc(f.a)}</p>
      </details>`).join('');
  },
};

/* --------------------------------------------------------------------------
   Router SPA berbasis hash: #beranda, #tagihan/pln, #spp, #pulsa/data, ...
   -------------------------------------------------------------------------- */
const Router = (() => {
  const ROUTES = {
    beranda: { title: 'Beranda', show: () => Dashboard.render() },
    tagihan: { title: 'Bayar Tagihan', show: (sub) => BillsView.show(sub) },
    spp: { title: 'Biaya Kuliah', show: () => {} },
    pulsa: { title: 'Pulsa & Paket Data', show: (sub) => PulsaView.show(sub) },
    riwayat: { title: 'Riwayat Transaksi', show: () => HistoryView.render() },
    profil: { title: 'Profil', show: () => ProfileView.render() },
    bantuan: { title: 'Bantuan', show: () => {} },
  };
  let active = null;
  let first = true;

  function handle() {
    const [name, sub] = location.hash.replace(/^#\/?/, '').split('/');
    const route = ROUTES[name] ? name : 'beranda';
    if (Modal.isOpen()) Modal.close();

    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== route; });
    $$('[data-route]').forEach((a) => {
      const on = a.dataset.route === route;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#topbar-page').textContent = ROUTES[route].title;
    document.title = `${ROUTES[route].title} · Lunasin`;
    ROUTES[route].show(sub);

    if (route !== active) {
      window.scrollTo(0, 0);
      // Pindahkan fokus ke judul halaman untuk pengguna pembaca layar / keyboard
      if (!first) $(`#view-${route} h1`)?.focus({ preventScroll: true });
    }
    active = route;
    first = false;
  }

  function init() {
    window.addEventListener('hashchange', handle);
    handle();
  }
  return { init, current: () => active };
})();

/* --------------------------------------------------------------------------
   Header: avatar pengguna, tanggal
   -------------------------------------------------------------------------- */
function renderHeader() {
  const { user } = Store.get();
  $('#topbar-avatar').textContent = user ? user.name.trim()[0].toUpperCase() : '';
  $('#topbar-avatar-icon').hidden = Boolean(user);
  $('#topbar-date').textContent = Fmt.date(new Date());
  $('#year').textContent = new Date().getFullYear();
}

/* --------------------------------------------------------------------------
   Bootstrap
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  Theme.init();
  Dashboard.init();
  BillsView.init();
  SppView.init();
  PulsaView.init();
  HistoryView.init();
  ProfileView.init();
  HelpView.init();
  renderHeader();

  // Render ulang bagian yang bergantung pada state setiap kali Store berubah
  Store.subscribe(() => {
    renderHeader();
    const r = Router.current();
    if (r === 'beranda') Dashboard.render();
    if (r === 'riwayat') HistoryView.render();
  });

  Router.init();
});
