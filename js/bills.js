/* ==========================================================================
   bills.js — Section "Bayar Tagihan": PLN, PDAM, Internet, Seminar/Event
   Alur: pilih kategori → input nomor → validasi → cek tagihan (loading)
         → hasil tagihan → checkout
   ========================================================================== */
'use strict';

const BillsView = (() => {
  const CATS = ['pln', 'pdam', 'internet', 'seminar'];
  let current = 'pln';
  let validator = null;

  const els = {};

  function init() {
    els.tabs = $('#bill-tabs');
    els.form = $('#bill-form');
    els.input = $('#bill-id');
    els.label = $('#bill-id-label');
    els.hint = $('#bill-id-hint');
    els.title = $('#bill-form-title');
    els.submit = $('#bill-submit');
    els.samples = $('#bill-samples');
    els.result = $('#bill-result');
    els.icon = $('#bill-input-icon');

    $$('[role="tab"]', els.tabs).forEach((tab) => tab.addEventListener('click', () => {
      location.hash = `#tagihan/${tab.dataset.cat}`;
    }));
    enableTabKeyboard(els.tabs, (tab) => { location.hash = `#tagihan/${tab.dataset.cat}`; });

    validator = liveValidate(els.input, (v) => Validate.billId(current, v));
    els.form.addEventListener('submit', onSubmit);
    setCategory('pln');
  }

  /** Dipanggil router: #tagihan/<kategori> */
  function show(sub) {
    const cat = CATS.includes(sub) ? sub : current;
    if (cat !== current) setCategory(cat);
  }

  function setCategory(cat) {
    current = cat;
    const c = DATA.categories[cat];
    const tab = $(`[data-cat="${cat}"]`, els.tabs);
    selectTab(els.tabs, tab);
    $('#bill-panel').setAttribute('aria-labelledby', tab.id);

    els.title.textContent = `Cek Tagihan ${c.label}`;
    els.label.textContent = c.idLabel;
    els.hint.textContent = c.hint;
    els.input.placeholder = c.placeholder;
    els.input.value = '';
    els.input.inputMode = c.alnum ? 'text' : 'numeric';
    els.input.maxLength = 12;
    els.icon.className = `fa-solid ${c.icon} input-icon`;
    validator.reset();

    // Chip contoh nomor (data simulasi) agar mudah dicoba saat demo
    els.samples.innerHTML = Object.entries(DATA.bills[cat]).map(([id, b]) => {
      const paid = isPaid(cat, id, b);
      return `<button type="button" class="chip" data-id="${id}">
                <span class="mono">${id}</span>${paid ? '<span class="chip__tag">Lunas</span>' : ''}
              </button>`;
    }).join('');
    $$('.chip', els.samples).forEach((chip) => chip.addEventListener('click', () => {
      els.input.value = chip.dataset.id;
      setFieldError(els.input, '');
      els.form.requestSubmit();
    }));

    renderEmpty();
  }

  const isPaid = (cat, id, bill) => bill.status === 'paid' || Store.isPaid(`${cat}:${id}`);

  function renderEmpty() {
    const c = DATA.categories[current];
    els.result.innerHTML = emptyState({
      icon: c.icon,
      title: 'Belum ada tagihan dicek',
      text: `Masukkan ${c.idLabel.toLowerCase()} lalu tekan <b>Cek Tagihan</b> untuk melihat rincian.`,
    });
  }

  function skeleton() {
    return `<div class="skeleton-card" aria-hidden="true">
              <div class="sk sk--circle"></div><div class="sk sk--line w-60"></div><div class="sk sk--line w-40"></div>
              <div class="sk sk--block"></div><div class="sk sk--line w-80"></div><div class="sk sk--line w-70"></div>
              <div class="sk sk--btn"></div>
            </div>
            <p class="sr-only">Sedang mengecek tagihan...</p>`;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const raw = els.input.value.trim();
    const error = Validate.billId(current, raw);
    setFieldError(els.input, error);
    if (error) {
      Toast.show(error, 'error', 'Input tidak valid');
      els.input.focus();
      return;
    }
    const id = DATA.categories[current].alnum ? raw.toUpperCase() : raw;
    const cat = current;

    setButtonLoading(els.submit, true, 'Mengecek...');
    els.result.setAttribute('aria-busy', 'true');
    els.result.innerHTML = skeleton();
    await fakeApi();
    setButtonLoading(els.submit, false);
    els.result.setAttribute('aria-busy', 'false');
    if (cat !== current) return; // pengguna pindah kategori saat loading

    const bill = DATA.bills[cat][id];
    if (!bill) {
      els.result.innerHTML = emptyState({
        icon: 'fa-magnifying-glass-minus',
        title: 'Tagihan tidak ditemukan',
        text: `Nomor <b class="mono">${esc(id)}</b> tidak terdaftar di ${DATA.categories[cat].label}. Periksa kembali nomor Anda.`,
      });
      els.result.firstElementChild.classList.add('is-error');
      Toast.show('Nomor pelanggan tidak terdaftar.', 'error', 'Tidak ditemukan');
      return;
    }
    renderBill(cat, id, bill);
    if (isPaid(cat, id, bill)) Toast.show('Tagihan ini sudah lunas, tidak perlu dibayar lagi.', 'info');
  }

  function renderBill(cat, id, bill) {
    const c = DATA.categories[cat];
    const paid = isPaid(cat, id, bill);
    const days = Fmt.daysFromToday(bill.dueDate);
    const overdue = !paid && days < 0;
    const dueBadge = paid ? ''
      : overdue ? `<span class="badge badge--danger">Lewat ${Math.abs(days)} hari</span>`
      : days <= 3 ? `<span class="badge badge--warning">${days === 0 ? 'Hari ini' : `${days} hari lagi`}</span>` : '';
    const total = bill.amount + bill.penalty + c.adminFee;
    const isSeminar = cat === 'seminar';

    const infoRows = [
      [isSeminar ? 'Nama Peserta' : 'Nama Pelanggan', esc(bill.name)],
      [isSeminar ? 'Lokasi' : 'Alamat', esc(bill.address)],
      [isSeminar ? 'Acara' : 'Periode Tagihan', esc(bill.period)],
      ...bill.extra.filter(([k]) => k !== 'Acara').map(([k, v]) => [k, esc(/^\d{4}-\d{2}-\d{2}$/.test(v) ? Fmt.date(v) : v)]),
      ['Jatuh Tempo', `${Fmt.date(bill.dueDate)} ${dueBadge}`],
    ];
    const costRows = [
      ['Tagihan Pokok', Fmt.rp(bill.amount)],
      ['Denda Keterlambatan', bill.penalty ? `<span class="text-danger">${Fmt.rp(bill.penalty)}</span>` : 'Rp0'],
      ['Biaya Admin', Fmt.rp(c.adminFee)],
    ];

    els.result.innerHTML = `
      <div class="bill-card ${paid ? 'is-paid' : ''}">
        <div class="bill-card__head">
          ${catIcon(cat, 'cat-icon--lg')}
          <div class="bill-card__id">
            <p class="muted small">${esc(c.idLabel)}</p>
            <p class="mono bill-card__num">${esc(id)}</p>
          </div>
          ${paid ? '<span class="badge badge--success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Lunas</span>'
                 : '<span class="badge badge--warning"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> Belum Lunas</span>'}
        </div>
        ${kvList(infoRows)}
        <div class="bill-card__cost">${kvList(costRows, 'kv--compact')}
          <div class="summary__total"><span>Total Bayar</span><strong>${paid ? Fmt.rp(0) : Fmt.rp(total)}</strong></div>
        </div>
        ${paid
          ? `<div class="alert alert--success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i>
               <div><b>Tagihan sudah lunas.</b> Tidak ada tagihan yang perlu dibayar untuk periode ini.</div></div>
             <button type="button" class="btn btn--block" disabled><i class="fa-solid fa-check-double" aria-hidden="true"></i> Sudah Dibayar</button>`
          : `${overdue ? `<div class="alert alert--danger"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div>Tagihan melewati jatuh tempo dan dikenakan denda ${Fmt.rp(bill.penalty)}.</div></div>` : ''}
             <button type="button" class="btn btn--primary btn--block btn--lg" id="bill-pay"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Lanjut ke Pembayaran</button>`}
      </div>`;

    const payBtn = $('#bill-pay');
    if (!payBtn) return;
    payBtn.addEventListener('click', () => {
      // Guard ganda: cek ulang status sebelum membuka checkout
      if (isPaid(cat, id, bill)) { Toast.show('Tagihan ini sudah lunas.', 'info'); renderBill(cat, id, bill); return; }
      Checkout.open({
        category: cat,
        title: `${c.label} — ${bill.name}`,
        subtitle: isSeminar ? bill.period : `Periode ${bill.period}`,
        customerId: id,
        customerName: bill.name,
        details: [
          [isSeminar ? 'Kode Booking' : 'ID Pelanggan', id],
          ['Nama', bill.name],
          [isSeminar ? 'Acara' : 'Periode', bill.period],
          ['Tagihan Pokok', Fmt.rp(bill.amount)],
          ...(bill.penalty ? [['Denda', Fmt.rp(bill.penalty)]] : []),
        ],
        amount: bill.amount + bill.penalty,
        adminFee: c.adminFee,
        paidKeys: [`${cat}:${id}`],
        onSuccess: () => { renderBill(cat, id, bill); refreshSampleTags(); },
      });
    });
  }

  function refreshSampleTags() {
    $$('.chip', els.samples).forEach((chip) => {
      const id = chip.dataset.id;
      if (isPaid(current, id, DATA.bills[current][id]) && !chip.querySelector('.chip__tag')) {
        chip.insertAdjacentHTML('beforeend', '<span class="chip__tag">Lunas</span>');
      }
    });
  }

  /** Dipanggil saat data demo di-reset */
  function refresh() { setCategory(current); }

  return { init, show, refresh };
})();
