/* ==========================================================================
   pulsa.js — Section "Isi Pulsa & Paket Data"
   - Deteksi provider otomatis dari prefix nomor HP
   - Pilih nominal pulsa (atau nominal custom) / paket data
   - Preview sebelum bayar → checkout
   ========================================================================== */
'use strict';

const PulsaView = (() => {
  const state = {
    mode: 'pulsa',     // 'pulsa' | 'data'
    provider: null,    // objek provider (hasil deteksi atau pilihan manual)
    nominal: null,     // nominal pulsa terpilih
    custom: false,     // true jika nominal berasal dari input custom
    pkg: null,         // paket data terpilih
  };
  const els = {};
  let phoneValidator = null;

  function init() {
    els.phone = $('#phone-input');
    els.badge = $('#phone-provider');
    els.grid = $('#provider-grid');
    els.tabs = $('#pulsa-tabs');
    els.nominalGrid = $('#nominal-grid');
    els.custom = $('#custom-nominal');
    els.packages = $('#package-list');
    els.preview = $('#pulsa-preview');

    renderProviders();
    renderNominals();

    // Nomor HP: hanya angka, ubah awalan +62 / 62 menjadi 0, deteksi provider
    phoneValidator = liveValidate(els.phone, Validate.phone);
    els.phone.addEventListener('input', () => {
      let v = els.phone.value.replace(/[\s-]/g, '');
      if (v.startsWith('+62')) v = `0${v.slice(3)}`;
      else if (v.startsWith('62')) v = `0${v.slice(2)}`;
      if (v !== els.phone.value) els.phone.value = v;
      onPhoneChange();
    });

    const choose = (tab) => setMode(tab.dataset.mode);
    $$('[role="tab"]', els.tabs).forEach((t) => t.addEventListener('click', () => choose(t)));
    enableTabKeyboard(els.tabs, choose);

    // Nominal custom
    els.custom.addEventListener('input', () => {
      const digits = els.custom.value.replace(/\D/g, '');
      els.custom.value = digits ? Number(digits).toLocaleString('id-ID') : '';
      const n = Number(digits);
      const err = validateCustom(digits);
      setFieldError(els.custom, digits ? err : '');
      if (digits && !err) { state.nominal = n; state.custom = true; }
      else if (state.custom) { state.nominal = null; }
      if (digits) markNominal(null);
      renderPreview();
    });

    renderPackages();
    renderPreview();
  }

  /** Dipanggil router: #pulsa/pulsa atau #pulsa/data */
  function show(sub) {
    if (sub === 'data' || sub === 'pulsa') setMode(sub);
  }

  function validateCustom(digits) {
    const n = Number(digits);
    if (!digits) return 'Nominal wajib diisi.';
    if (n < 5000) return 'Minimal Rp5.000.';
    if (n > 1000000) return 'Maksimal Rp1.000.000.';
    if (n % 1000 !== 0) return 'Nominal harus kelipatan Rp1.000.';
    return '';
  }

  /* ---------------- Provider ---------------- */
  function renderProviders() {
    els.grid.innerHTML = DATA.providers.map((p) => `
      <button type="button" class="provider" data-key="${p.key}" aria-pressed="false">
        <span class="provider__logo" style="--pc:${p.color};--pf:${p.fg}" aria-hidden="true">${esc(p.logo)}</span>
        <span class="provider__name">${esc(p.name)}</span>
        <span class="provider__check" aria-hidden="true"><i class="fa-solid fa-circle-check"></i></span>
      </button>`).join('');
    $$('.provider', els.grid).forEach((btn) => btn.addEventListener('click', () => {
      const p = DATA.providers.find((x) => x.key === btn.dataset.key);
      const detected = detectProvider(els.phone.value);
      if (detected && detected.key !== p.key) {
        Toast.show(`Nomor ${els.phone.value} terdaftar sebagai ${detected.name}. Provider mengikuti nomor HP.`, 'warning');
        return;
      }
      setProvider(p);
    }));
  }

  function setProvider(p) {
    const changed = state.provider?.key !== p?.key;
    state.provider = p;
    $$('.provider', els.grid).forEach((b) => {
      const on = p && b.dataset.key === p.key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(Boolean(on)));
    });
    if (changed) { state.pkg = null; renderPackages(); }
    renderPreview();
  }

  function onPhoneChange() {
    const v = els.phone.value;
    const p = detectProvider(v);
    if (p) {
      els.badge.innerHTML = `<span class="provider__dot" style="background:${p.color}"></span>${esc(p.name)}`;
      els.badge.hidden = false;
      setProvider(p);
    } else {
      els.badge.hidden = true;
      if (v.length >= 4 && state.provider) setProvider(null);
      else renderPreview();
    }
  }

  /* ---------------- Mode pulsa / data ---------------- */
  function setMode(mode) {
    state.mode = mode;
    const tab = $(`[data-mode="${mode}"]`, els.tabs);
    selectTab(els.tabs, tab);
    $('#pulsa-panel-pulsa').hidden = mode !== 'pulsa';
    $('#pulsa-panel-data').hidden = mode !== 'data';
    renderPreview();
  }

  function renderNominals() {
    els.nominalGrid.innerHTML = DATA.pulsaNominals.map((n) => `
      <button type="button" class="nominal" data-n="${n}" aria-pressed="false">
        <span class="nominal__value">${Fmt.num(n / 1000)}<small>rb</small></span>
        <span class="nominal__price">Harga ${Fmt.rp(DATA.pulsaPrice(n))}</span>
      </button>`).join('');
    $$('.nominal', els.nominalGrid).forEach((b) => b.addEventListener('click', () => {
      state.nominal = Number(b.dataset.n);
      state.custom = false;
      els.custom.value = '';
      setFieldError(els.custom, '');
      els.custom.classList.remove('is-valid');
      markNominal(b);
      renderPreview();
    }));
  }

  function markNominal(active) {
    $$('.nominal', els.nominalGrid).forEach((b) => {
      b.classList.toggle('is-active', b === active);
      b.setAttribute('aria-pressed', String(b === active));
    });
  }

  function renderPackages() {
    if (!state.provider) {
      els.packages.innerHTML = emptyState({
        icon: 'fa-signal', title: 'Pilih provider dulu',
        text: 'Masukkan nomor HP atau pilih provider untuk melihat paket data yang tersedia.',
      });
      return;
    }
    const list = DATA.packagesFor(state.provider.key);
    els.packages.innerHTML = list.map((p) => `
      <button type="button" class="package ${state.pkg?.id === p.id ? 'is-active' : ''}" data-id="${p.id}" aria-pressed="${state.pkg?.id === p.id}">
        <span class="package__quota">${esc(p.quota)}</span>
        <span class="package__info"><span class="package__name">${esc(p.name)}</span>
          <span class="muted small">${p.days} hari · ${esc(p.note)}</span></span>
        <span class="package__price">${Fmt.rp(p.price)}</span>
      </button>`).join('');
    $$('.package', els.packages).forEach((b) => b.addEventListener('click', () => {
      state.pkg = list.find((x) => x.id === b.dataset.id);
      $$('.package', els.packages).forEach((x) => {
        x.classList.toggle('is-active', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      });
      renderPreview();
    }));
  }

  /* ---------------- Preview ---------------- */
  function currentProduct() {
    if (state.mode === 'pulsa') {
      if (!state.nominal) return null;
      return { label: `Pulsa ${Fmt.rp(state.nominal)}`, price: DATA.pulsaPrice(state.nominal), detail: `Nominal ${Fmt.rp(state.nominal)}` };
    }
    if (!state.pkg) return null;
    return { label: `${state.pkg.name} ${state.pkg.quota}`, price: state.pkg.price, detail: `${state.pkg.quota} · ${state.pkg.days} hari` };
  }

  function renderPreview() {
    const phone = els.phone.value;
    const phoneOk = !Validate.phone(phone);
    const product = currentProduct();
    const p = state.provider;
    const ready = phoneOk && p && product;

    els.preview.innerHTML = `
      <h2 class="card__title"><i class="fa-solid fa-receipt" aria-hidden="true"></i> Ringkasan Pembelian</h2>
      <div class="preview-phone">
        ${p ? `<span class="provider__logo provider__logo--sm" style="--pc:${p.color};--pf:${p.fg}" aria-hidden="true">${esc(p.logo)}</span>`
            : '<span class="provider__logo provider__logo--sm is-empty" aria-hidden="true"><i class="fa-solid fa-sim-card"></i></span>'}
        <div><p class="muted small">Nomor tujuan</p><p class="mono preview-phone__num">${phone ? esc(groupBy(phone, 4)) : '—'}</p></div>
      </div>
      ${kvList([
        ['Provider', p ? esc(p.name) : '<span class="muted">Belum terdeteksi</span>'],
        ['Jenis', state.mode === 'pulsa' ? 'Pulsa Reguler' : 'Paket Data'],
        ['Produk', product ? esc(product.detail) : '<span class="muted">Belum dipilih</span>'],
        ['Harga', product ? Fmt.rp(product.price) : '—'],
        ['Biaya admin', '<span class="text-success">Gratis</span>'],
      ])}
      <div class="summary__total"><span>Total</span><strong>${product ? Fmt.rp(product.price) : 'Rp0'}</strong></div>
      <button type="button" class="btn btn--primary btn--block btn--lg" id="pulsa-next" ${ready ? '' : 'aria-disabled="true"'}>
        <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Lanjut ke Pembayaran
      </button>
      <p class="muted small center">${ready ? 'Periksa kembali nomor tujuan sebelum membayar.' : 'Lengkapi nomor HP dan pilih produk.'}</p>`;
    $('#pulsa-next').addEventListener('click', proceed);
  }

  /** Validasi menyeluruh sebelum checkout (submit) */
  function proceed() {
    const phoneErr = Validate.phone(els.phone.value);
    setFieldError(els.phone, phoneErr);
    if (phoneErr) { Toast.show(phoneErr, 'error', 'Nomor HP tidak valid'); els.phone.focus(); return; }
    if (state.mode === 'pulsa' && state.custom === false && !state.nominal && els.custom.value) {
      const err = validateCustom(els.custom.value.replace(/\D/g, ''));
      setFieldError(els.custom, err);
    }
    const product = currentProduct();
    if (!product) {
      Toast.show(state.mode === 'pulsa' ? 'Pilih nominal pulsa atau isi nominal lain yang valid.' : 'Pilih salah satu paket data.', 'error', 'Produk belum dipilih');
      return;
    }
    const p = state.provider;
    const phone = els.phone.value;
    const cat = state.mode === 'pulsa' ? 'pulsa' : 'data';
    Checkout.open({
      category: cat,
      title: `${product.label} ${p.name}`,
      subtitle: `Ke ${groupBy(phone, 4)}`,
      customerId: phone,
      customerName: p.name,
      details: [
        ['Nomor Tujuan', phone],
        ['Provider', p.name],
        [cat === 'pulsa' ? 'Nominal' : 'Paket', product.detail],
        ['Harga', Fmt.rp(product.price)],
      ],
      amount: product.price,
      adminFee: 0,
      paidKeys: [],
      onSuccess: () => {
        // Reset pilihan produk, nomor tetap disimpan untuk pembelian berikutnya
        state.nominal = null; state.custom = false; state.pkg = null;
        els.custom.value = '';
        markNominal(null);
        renderPackages();
        renderPreview();
      },
    });
  }

  return { init, show };
})();
