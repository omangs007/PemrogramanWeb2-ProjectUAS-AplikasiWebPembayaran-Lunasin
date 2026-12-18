/* ==========================================================================
   spp.js — Fitur unggulan: Cicilan Biaya Kuliah / SPP
   - Cari via NIM (12 digit) → daftar cicilan satu semester, pilih beberapa
     cicilan sekaligus, total dihitung otomatis.
   - Cari via Kode Tagihan (15 digit) → detail satu tagihan.
   ========================================================================== */
'use strict';

const SppView = (() => {
  let nim = null;              // NIM yang sedang ditampilkan
  const selected = new Set();  // kode tagihan yang dicentang
  const els = {};

  const keyOf = (code) => `spp:${code}`;
  const isPaid = (item) => item.status === 'paid' || Store.isPaid(keyOf(item.code));

  /** Cari tagihan berdasarkan kode di seluruh mahasiswa */
  function findByCode(code) {
    for (const [n, s] of Object.entries(DATA.spp)) {
      const item = s.items.find((i) => i.code === code);
      if (item) return { nim: n, student: s, item, index: s.items.indexOf(item) };
    }
    return null;
  }

  function init() {
    els.tabs = $('#spp-tabs');
    els.nimForm = $('#nim-form');
    els.nimInput = $('#nim-input');
    els.nimBtn = $('#nim-submit');
    els.result = $('#spp-result');
    els.codeForm = $('#code-form');
    els.codeInput = $('#code-input');
    els.codeBtn = $('#code-submit');
    els.codeResult = $('#code-result');

    const choose = (tab) => {
      selectTab(els.tabs, tab);
      $('#spp-panel-nim').hidden = tab.id !== 'spp-tab-nim';
      $('#spp-panel-code').hidden = tab.id !== 'spp-tab-code';
    };
    $$('[role="tab"]', els.tabs).forEach((t) => t.addEventListener('click', () => choose(t)));
    enableTabKeyboard(els.tabs, choose);

    liveValidate(els.nimInput, Validate.nim);
    liveValidate(els.codeInput, Validate.billCode);
    els.nimForm.addEventListener('submit', onNimSubmit);
    els.codeForm.addEventListener('submit', onCodeSubmit);

    // Chip contoh data
    $('#nim-samples').innerHTML = Object.entries(DATA.spp).map(([n, s]) =>
      `<button type="button" class="chip" data-v="${n}"><span class="mono">${n}</span><span class="chip__sub">${esc(s.name.split(' ')[0])}</span></button>`).join('');
    const codes = ['986248962486438', '986248960000105', '986248960000204', '986248960000101'];
    $('#code-samples').innerHTML = codes.map((c) => `<button type="button" class="chip" data-v="${c}"><span class="mono">${c}</span></button>`).join('');
    $$('#nim-samples .chip').forEach((c) => c.addEventListener('click', () => { els.nimInput.value = c.dataset.v; els.nimForm.requestSubmit(); }));
    $$('#code-samples .chip').forEach((c) => c.addEventListener('click', () => { els.codeInput.value = c.dataset.v; els.codeForm.requestSubmit(); }));

    els.result.innerHTML = emptyState({
      icon: 'fa-graduation-cap',
      title: 'Masukkan NIM Anda',
      text: 'Daftar cicilan semester berjalan akan muncul di sini. Anda bisa memilih beberapa cicilan untuk dibayar sekaligus.',
    });
    els.codeResult.innerHTML = '';
  }

  /* ---------------- Cari via NIM ---------------- */
  async function onNimSubmit(e) {
    e.preventDefault();
    const value = els.nimInput.value.trim();
    const err = Validate.nim(value);
    setFieldError(els.nimInput, err);
    if (err) { Toast.show(err, 'error', 'NIM tidak valid'); els.nimInput.focus(); return; }

    setButtonLoading(els.nimBtn, true, 'Memuat...');
    els.result.setAttribute('aria-busy', 'true');
    els.result.innerHTML = `<div class="card">${'<div class="sk sk--row"></div>'.repeat(6)}</div><p class="sr-only">Memuat tagihan...</p>`;
    await fakeApi();
    setButtonLoading(els.nimBtn, false);
    els.result.setAttribute('aria-busy', 'false');

    if (!DATA.spp[value]) {
      nim = null;
      els.result.innerHTML = `<div class="card">${emptyState({
        icon: 'fa-user-xmark',
        title: 'NIM tidak terdaftar',
        text: `NIM <b class="mono">${esc(value)}</b> tidak ditemukan di sistem akademik. Pastikan NIM yang Anda masukkan benar.`,
      })}</div>`;
      Toast.show('NIM tidak terdaftar di sistem.', 'error', 'Tidak ditemukan');
      return;
    }
    nim = value;
    selected.clear();
    renderStudent();
    Toast.show(`Tagihan ${DATA.spp[value].name} berhasil dimuat.`, 'success');
  }

  function renderStudent() {
    const s = DATA.spp[nim];
    const unpaid = s.items.filter((i) => !isPaid(i));
    const totalAll = s.items.reduce((a, i) => a + i.amount, 0);
    const totalPaid = s.items.filter(isPaid).reduce((a, i) => a + i.amount, 0);
    const pct = Math.round((totalPaid / totalAll) * 100);
    const initials = s.name.split(' ').map((w) => w[0]).slice(0, 2).join('');

    const rows = s.items.map((item, idx) => {
      const paid = isPaid(item);
      const days = Fmt.daysFromToday(item.dueDate);
      const due = paid ? '' : days < 0 ? '<span class="badge badge--danger badge--xs">Lewat tempo</span>' : '';
      return `
        <tr class="${paid ? 'is-paid' : ''} ${selected.has(item.code) ? 'is-selected' : ''}" data-code="${item.code}">
          <td class="col-check">
            <input type="checkbox" class="check" id="spp-c-${item.code}" value="${item.code}"
              ${paid ? 'disabled' : ''} ${selected.has(item.code) ? 'checked' : ''}
              aria-label="Pilih ${esc(item.desc)}">
          </td>
          <td class="col-no" data-label="No">${idx + 1}</td>
          <td class="col-desc" data-label="Deskripsi">
            <label for="spp-c-${item.code}" class="desc-label">${esc(item.desc)}</label>
            <span class="muted small mono">${item.code}</span>
          </td>
          <td data-label="Jatuh Tempo">${Fmt.dateShort(item.dueDate)} ${due}</td>
          <td class="num" data-label="Jumlah"><strong>${Fmt.rp(item.amount)}</strong></td>
          <td data-label="Status">${paid
            ? '<span class="badge badge--success"><i class="fa-solid fa-check" aria-hidden="true"></i> Lunas</span>'
            : '<span class="badge badge--warning">Belum Lunas</span>'}</td>
        </tr>`;
    }).join('');

    els.result.innerHTML = `
      <section class="card student-card" aria-label="Data mahasiswa">
        <span class="avatar avatar--lg" aria-hidden="true">${esc(initials)}</span>
        <div class="student-card__info">
          <p class="student-card__name">${esc(s.name)}</p>
          <p class="muted">${esc(s.program)} · Angkatan ${s.year}</p>
          <p class="small mono">NIM ${nim}</p>
        </div>
        <div class="student-card__sem">
          <p class="muted small">Semester</p>
          <p class="student-card__semval">${esc(s.semesterLabel)} <span class="badge badge--neutral mono">${s.semester}</span></p>
          <div class="progress progress--label" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres pelunasan">
            <span style="width:${pct}%"></span>
          </div>
          <p class="small muted">${pct}% terbayar · ${Fmt.rp(totalPaid)} dari ${Fmt.rp(totalAll)}</p>
        </div>
      </section>

      <section class="card" aria-labelledby="spp-table-title">
        <div class="card__head">
          <h2 class="card__title" id="spp-table-title">Daftar Tagihan Semester</h2>
          <label class="check-all ${unpaid.length ? '' : 'is-disabled'}">
            <input type="checkbox" class="check" id="spp-all" ${unpaid.length ? '' : 'disabled'}
              ${unpaid.length && unpaid.every((i) => selected.has(i.code)) ? 'checked' : ''}>
            Pilih semua yang belum lunas
          </label>
        </div>
        <div class="table-wrap">
          <table class="table table--spp">
            <caption class="sr-only">Daftar cicilan biaya kuliah ${esc(s.name)} semester ${esc(s.semesterLabel)}</caption>
            <thead><tr>
              <th scope="col" class="col-check"><span class="sr-only">Pilih</span></th>
              <th scope="col" class="col-no">No</th>
              <th scope="col">Deskripsi</th>
              <th scope="col">Jatuh Tempo</th>
              <th scope="col" class="num">Jumlah</th>
              <th scope="col">Status</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        ${unpaid.length ? '' : '<div class="alert alert--success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><div><b>Semua tagihan semester ini sudah lunas.</b> Terima kasih!</div></div>'}
      </section>

      <div class="pay-bar" id="spp-paybar" role="region" aria-label="Ringkasan pembayaran">
        <div class="pay-bar__info">
          <p class="muted small" id="spp-count" aria-live="polite"></p>
          <p class="pay-bar__total" id="spp-total">Rp0</p>
        </div>
        <button type="button" class="btn btn--primary btn--lg" id="spp-pay"><i class="fa-solid fa-wallet" aria-hidden="true"></i> Bayar Cicilan</button>
      </div>`;

    // Event: centang per item
    $$('tbody .check', els.result).forEach((cb) => cb.addEventListener('change', () => {
      cb.checked ? selected.add(cb.value) : selected.delete(cb.value);
      cb.closest('tr').classList.toggle('is-selected', cb.checked);
      updateTotals();
    }));
    // Klik baris (di luar checkbox/label) juga mencentang
    $$('tbody tr', els.result).forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('input, label')) return;
      const cb = $('.check', tr);
      if (cb.disabled) { Toast.show('Cicilan ini sudah lunas.', 'info'); return; }
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event('change'));
    }));
    // Pilih semua
    const all = $('#spp-all');
    all.addEventListener('change', () => {
      $$('tbody .check:not(:disabled)', els.result).forEach((cb) => {
        cb.checked = all.checked;
        all.checked ? selected.add(cb.value) : selected.delete(cb.value);
        cb.closest('tr').classList.toggle('is-selected', all.checked);
      });
      updateTotals();
    });
    $('#spp-pay').addEventListener('click', payNim);
    updateTotals();
  }

  /** Hitung ulang total berdasarkan cicilan yang dicentang */
  function updateTotals() {
    const s = DATA.spp[nim];
    const items = s.items.filter((i) => selected.has(i.code));
    const total = items.reduce((a, i) => a + i.amount, 0);
    $('#spp-count').textContent = items.length ? `${items.length} cicilan dipilih` : 'Belum ada cicilan dipilih';
    $('#spp-total').textContent = Fmt.rp(total);
    $('#spp-paybar').classList.toggle('is-active', items.length > 0);
    $('#spp-pay').innerHTML = `<i class="fa-solid fa-wallet" aria-hidden="true"></i> Bayar${items.length ? ` (${items.length})` : ''}`;
    const unpaid = s.items.filter((i) => !isPaid(i));
    const all = $('#spp-all');
    if (all) {
      all.checked = unpaid.length > 0 && unpaid.every((i) => selected.has(i.code));
      all.indeterminate = items.length > 0 && !all.checked;
    }
  }

  function payNim() {
    const s = DATA.spp[nim];
    const items = s.items.filter((i) => selected.has(i.code) && !isPaid(i));
    if (!items.length) {
      Toast.show('Pilih minimal satu cicilan yang belum lunas untuk dibayar.', 'error', 'Belum ada pilihan');
      $('#spp-paybar').classList.remove('shake');
      void $('#spp-paybar').offsetWidth;
      $('#spp-paybar').classList.add('shake');
      return;
    }
    openCheckout(nim, s, items, () => { selected.clear(); renderStudent(); });
  }

  function openCheckout(n, s, items, onSuccess) {
    Checkout.open({
      category: 'spp',
      title: `Biaya Kuliah — ${s.name}`,
      subtitle: `${s.program} · Semester ${s.semesterLabel}`,
      customerId: n,
      customerName: s.name,
      details: [
        ['NIM', n],
        ['Nama', s.name],
        ['Semester', `${s.semesterLabel} (${s.semester})`],
        ...items.map((i) => [i.desc, Fmt.rp(i.amount)]),
      ],
      amount: items.reduce((a, i) => a + i.amount, 0),
      adminFee: DATA.categories.spp.adminFee,
      paidKeys: items.map((i) => keyOf(i.code)),
      onSuccess,
    });
  }

  /* ---------------- Cari via Kode Tagihan ---------------- */
  async function onCodeSubmit(e) {
    e.preventDefault();
    const code = els.codeInput.value.trim();
    const err = Validate.billCode(code);
    setFieldError(els.codeInput, err);
    if (err) { Toast.show(err, 'error', 'Kode tidak valid'); els.codeInput.focus(); return; }

    setButtonLoading(els.codeBtn, true, 'Mencari...');
    els.codeResult.innerHTML = '<div class="card"><div class="sk sk--row"></div><div class="sk sk--block"></div></div>';
    await fakeApi();
    setButtonLoading(els.codeBtn, false);

    const found = findByCode(code);
    if (!found) {
      els.codeResult.innerHTML = `<div class="card">${emptyState({
        icon: 'fa-file-circle-xmark',
        title: 'Kode tagihan tidak ditemukan',
        text: `Kode <b class="mono">${esc(code)}</b> tidak terdaftar. Periksa kembali kode pada kartu tagihan Anda.`,
      })}</div>`;
      Toast.show('Kode tagihan tidak ditemukan.', 'error');
      return;
    }
    renderCode(found);
  }

  function renderCode({ nim: n, student: s, item }) {
    const paid = isPaid(item);
    const typeLabel = { SPP: 'Tagihan SPP', UTS: 'Tagihan UTS', UAS: 'Tagihan UAS', PRAKTIKUM: 'Tagihan Praktikum', KEMAHASISWAAN: 'Dana Kemahasiswaan', KKN: 'Tagihan KKN', SKRIPSI: 'Tagihan Skripsi' }[item.type] || item.type;
    const status = paid ? 'Lunas' : 'Belum Lunas';

    els.codeResult.innerHTML = `
      <section class="card code-card" aria-label="Detail kode tagihan">
        <div class="code-strip" aria-label="Ringkasan tagihan">
          <span class="mono">${item.code}</span><span class="code-strip__sep" aria-hidden="true">|</span>
          <span>${esc(typeLabel)}</span><span class="code-strip__sep" aria-hidden="true">|</span>
          <span>Semester ${s.semester}</span><span class="code-strip__sep" aria-hidden="true">|</span>
          <span class="badge ${paid ? 'badge--success' : 'badge--warning'}">${status}</span>
        </div>
        ${kvList([
          ['Kode Tagihan', `<span class="mono">${item.code}</span>`],
          ['Jenis Tagihan', esc(typeLabel)],
          ['Deskripsi', esc(item.desc)],
          ['Semester', `${esc(s.semesterLabel)} (${s.semester})`],
          ['NIM', `<span class="mono">${n}</span>`],
          ['Nama Mahasiswa', esc(s.name)],
          ['Program Studi', esc(s.program)],
          ['Jatuh Tempo', Fmt.date(item.dueDate)],
          ['Jumlah', `<strong>${Fmt.rp(item.amount)}</strong>`],
        ])}
        ${paid
          ? '<div class="alert alert--success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><div><b>Tagihan ini sudah lunas.</b> Tidak dapat dibayar ulang.</div></div>'
          : '<button type="button" class="btn btn--primary btn--block btn--lg" id="code-pay"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Bayar Tagihan Ini</button>'}
      </section>`;

    const btn = $('#code-pay');
    if (btn) {
      btn.addEventListener('click', () => {
        if (isPaid(item)) { Toast.show('Tagihan ini sudah lunas.', 'info'); return; }
        openCheckout(n, s, [item], () => {
          renderCode({ nim: n, student: s, item });
          if (nim === n) { selected.delete(item.code); renderStudent(); }
        });
      });
    } else {
      Toast.show('Tagihan ini sudah lunas.', 'info');
    }
  }

  /** Dipanggil saat data demo di-reset */
  function refresh() {
    if (nim) { selected.clear(); renderStudent(); }
    els.codeResult.innerHTML = '';
  }

  return { init, refresh };
})();
