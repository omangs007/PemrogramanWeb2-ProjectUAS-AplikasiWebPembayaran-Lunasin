/* ==========================================================================
   payment.js — Alur pembayaran bersama (dipakai semua layanan) + struk.
   Alur: Ringkasan & pilih metode → Instruksi (VA / QRIS / Teller)
         → Memproses → Berhasil (struk, cetak, PDF)
   ========================================================================== */
'use strict';

const METHODS = [
  { key: 'va', name: 'Virtual Account', desc: 'Transfer via ATM, m-Banking, atau Internet Banking', icon: 'fa-building-columns' },
  { key: 'qris', name: 'QRIS', desc: 'Scan dengan e-wallet atau m-Banking apa pun', icon: 'fa-qrcode' },
  { key: 'teller', name: 'Bayar di Teller / Kasir', desc: 'Tunjukkan kode bayar di kantor pos atau gerai mitra', icon: 'fa-store' },
  { key: 'saldo', name: 'Saldo Lunasin', desc: 'Bayar instan dari saldo dompet', icon: 'fa-wallet' },
];

const Checkout = (() => {
  const QRIS_SECONDS = 5 * 60; // batas waktu QRIS: 5 menit

  let order = null;   // data pesanan yang sedang dibayar
  let method = null;  // kunci metode terpilih
  let bankKey = null; // bank terpilih untuk VA
  let payRef = '';    // nomor VA / kode bayar / ID QR
  let qrTimer = null;
  let busy = false;

  /**
   * Buka checkout.
   * @param {object} o {
   *   category, title, subtitle, customerId, customerName,
   *   details: [[label, value], ...], amount, adminFee,
   *   paidKeys: [...], onSuccess(tx)
   * }
   */
  function open(o) {
    order = { adminFee: 0, details: [], paidKeys: [], ...o };
    order.total = order.amount + order.adminFee;
    method = null;
    bankKey = DATA.banks[0].key;
    busy = false;
    Modal.open({ title: 'Konfirmasi Pembayaran', size: 'md', onClose: cleanup, body: '', footer: '' });
    renderSelect();
  }

  function cleanup() {
    clearInterval(qrTimer);
    qrTimer = null;
  }

  /* ---------------- Langkah 1: ringkasan + pilih metode ---------------- */
  function summaryHTML() {
    const rows = order.details.map(([k, v]) => [k, esc(v)]);
    return `
      <section class="summary" aria-label="Ringkasan tagihan">
        <div class="summary__head">
          ${catIcon(order.category)}
          <div>
            <p class="summary__title">${esc(order.title)}</p>
            <p class="muted small">${esc(order.subtitle || DATA.categories[order.category]?.label || '')}</p>
          </div>
        </div>
        ${kvList(rows)}
        ${kvList([
          ['Subtotal', Fmt.rp(order.amount)],
          ['Biaya admin', order.adminFee ? Fmt.rp(order.adminFee) : '<span class="text-success">Gratis</span>'],
        ], 'kv--compact')}
        <div class="summary__total"><span>Total Bayar</span><strong>${Fmt.rp(order.total)}</strong></div>
      </section>`;
  }

  function renderSelect() {
    cleanup();
    const balance = Store.get().balance;
    const methodsHTML = METHODS.map((m) => {
      const insufficient = m.key === 'saldo' && balance < order.total;
      const extra = m.key === 'saldo'
        ? `<span class="method__meta ${insufficient ? 'text-danger' : ''}">Saldo ${Fmt.rp(balance)}${insufficient ? ' · tidak cukup' : ''}</span>`
        : '';
      return `
        <label class="method ${insufficient ? 'is-disabled' : ''}">
          <input type="radio" name="pay-method" value="${m.key}" ${method === m.key ? 'checked' : ''} ${insufficient ? 'disabled' : ''}>
          <span class="method__icon" aria-hidden="true"><i class="fa-solid ${m.icon}"></i></span>
          <span class="method__text"><span class="method__name">${m.name}</span><span class="method__desc">${m.desc}</span>${extra}</span>
          <span class="method__check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
        </label>`;
    }).join('');

    const banksHTML = DATA.banks.map((b) => `
      <label class="bank-chip">
        <input type="radio" name="va-bank" value="${b.key}" ${bankKey === b.key ? 'checked' : ''}>
        <span style="--bank:${b.color}">${b.name}</span>
      </label>`).join('');

    Modal.update({
      title: 'Konfirmasi Pembayaran',
      dismissible: true,
      body: `
        <div class="checkout">
          ${summaryHTML()}
          <fieldset class="methods" aria-describedby="method-error">
            <legend>Pilih Metode Pembayaran</legend>
            <div class="methods__list">${methodsHTML}</div>
            <div class="bank-picker" id="bank-picker" ${method === 'va' ? '' : 'hidden'}>
              <p class="bank-picker__label" id="bank-label">Pilih bank Virtual Account</p>
              <div class="bank-picker__list" role="radiogroup" aria-labelledby="bank-label">${banksHTML}</div>
            </div>
            <p class="field-error" id="method-error" hidden></p>
          </fieldset>
        </div>`,
      footer: `
        <button type="button" class="btn btn--ghost" id="co-cancel">Batal</button>
        <button type="button" class="btn btn--primary" id="co-pay"><i class="fa-solid fa-lock" aria-hidden="true"></i> Bayar Sekarang</button>`,
    });

    $$('input[name="pay-method"]').forEach((r) => r.addEventListener('change', () => {
      method = r.value;
      $('#bank-picker').hidden = method !== 'va';
      const err = $('#method-error');
      err.hidden = true;
      err.textContent = '';
    }));
    $$('input[name="va-bank"]').forEach((r) => r.addEventListener('change', () => { bankKey = r.value; }));
    $('#co-cancel').addEventListener('click', () => Modal.close());
    $('#co-pay').addEventListener('click', onPayNow);
  }

  /** Validasi pilihan metode, lalu lanjut ke instruksi / proses */
  function onPayNow() {
    if (!method) {
      const err = $('#method-error');
      err.innerHTML = '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> Silakan pilih metode pembayaran terlebih dahulu.';
      err.hidden = false;
      $('.methods').classList.remove('shake');
      void $('.methods').offsetWidth; // restart animasi
      $('.methods').classList.add('shake');
      Toast.show('Pilih metode pembayaran terlebih dahulu.', 'error');
      $('input[name="pay-method"]:not(:disabled)').focus();
      return;
    }
    if (method === 'saldo') {
      if (Store.get().balance < order.total) { Toast.show('Saldo tidak mencukupi.', 'error'); return; }
      process();
      return;
    }
    if (method === 'va') {
      const bank = DATA.banks.find((b) => b.key === bankKey);
      payRef = bank.prefix + randomDigits(11); // 16 digit
    } else if (method === 'qris') {
      payRef = `QR${Date.now().toString(36).toUpperCase()}${randomCode(4)}`;
    } else {
      payRef = `LNS${randomCode(9)}`;
    }
    renderInstruction();
  }

  /* ---------------- Langkah 2: instruksi pembayaran ---------------- */
  function renderInstruction() {
    const footer = `
      <button type="button" class="btn btn--ghost" id="co-back"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Ganti Metode</button>
      <button type="button" class="btn btn--primary" id="co-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Saya Sudah Bayar</button>`;
    let body = '';
    let title = '';

    if (method === 'va') {
      const bank = DATA.banks.find((b) => b.key === bankKey);
      const expire = new Date(Date.now() + 24 * 3600 * 1000);
      title = `Virtual Account ${bank.name}`;
      body = `
        <div class="pay-box">
          <p class="pay-box__label">Nomor Virtual Account ${bank.name}</p>
          <div class="pay-box__code">
            <span class="mono" id="pay-code">${groupBy(payRef)}</span>
            <button type="button" class="btn btn--soft btn--sm" data-copy="${payRef}"><i class="fa-regular fa-copy" aria-hidden="true"></i> Salin</button>
          </div>
          <div class="pay-box__row"><span>Total pembayaran</span><strong>${Fmt.rp(order.total)}</strong></div>
          <div class="pay-box__row"><span>Bayar sebelum</span><strong>${Fmt.dateTime(expire)}</strong></div>
        </div>
        <h3 class="section-title">Cara Pembayaran</h3>
        <div class="accordion">
          <details open><summary>ATM ${bank.name}</summary><ol>
            <li>Masukkan kartu ATM dan PIN Anda.</li>
            <li>Pilih menu <b>Transaksi Lainnya → Transfer → Virtual Account</b>.</li>
            <li>Masukkan nomor VA <b class="mono">${groupBy(payRef)}</b>.</li>
            <li>Periksa nama &amp; nominal <b>${Fmt.rp(order.total)}</b>, lalu konfirmasi.</li>
            <li>Simpan struk ATM sebagai bukti pembayaran.</li></ol></details>
          <details><summary>Mobile Banking ${bank.name}</summary><ol>
            <li>Buka aplikasi m-Banking ${bank.name} dan login.</li>
            <li>Pilih <b>Transfer → Virtual Account</b>.</li>
            <li>Tempel nomor VA lalu tekan <b>Lanjut</b>.</li>
            <li>Masukkan PIN untuk menyelesaikan transaksi.</li></ol></details>
          <details><summary>Internet Banking ${bank.name}</summary><ol>
            <li>Login ke Internet Banking ${bank.name}.</li>
            <li>Pilih <b>Pembayaran → Virtual Account</b>.</li>
            <li>Masukkan nomor VA dan nominal, lalu verifikasi dengan token.</li></ol></details>
        </div>`;
    } else if (method === 'qris') {
      title = 'Bayar dengan QRIS';
      body = `
        <div class="qris">
          <div class="qris__card">
            <div class="qris__top"><span class="qris__logo">QRIS</span><span class="muted small">Dicetak oleh: Lunasin</span></div>
            <div class="qris__code-wrap">
              <div class="qris__code" id="qris-code" role="img" aria-label="Kode QR pembayaran ${Fmt.rp(order.total)}"></div>
              <div class="qris__expired" id="qris-expired" hidden>
                <i class="fa-solid fa-clock" aria-hidden="true"></i>
                <p>QR kedaluwarsa</p>
                <button type="button" class="btn btn--primary btn--sm" id="qris-renew"><i class="fa-solid fa-rotate" aria-hidden="true"></i> Buat QR Baru</button>
              </div>
            </div>
            <p class="qris__merchant">LUNASIN · NMID ID${randomDigits(13)}</p>
            <p class="qris__amount">${Fmt.rp(order.total)}</p>
          </div>
          <div class="countdown" id="qris-countdown">
            <div class="countdown__text"><i class="fa-regular fa-clock" aria-hidden="true"></i> Selesaikan dalam <strong id="qris-timer">05:00</strong></div>
            <div class="progress" aria-hidden="true"><span id="qris-progress"></span></div>
          </div>
          <ol class="steps">
            <li>Buka aplikasi e-wallet atau m-Banking yang mendukung QRIS.</li>
            <li>Pilih menu <b>Scan / Bayar</b>, arahkan kamera ke kode QR.</li>
            <li>Pastikan nominal <b>${Fmt.rp(order.total)}</b>, lalu konfirmasi dengan PIN.</li>
          </ol>
        </div>`;
    } else {
      const expire = new Date(Date.now() + 2 * 24 * 3600 * 1000);
      title = 'Bayar di Teller / Kasir';
      const locs = DATA.tellerLocations(order.category).map((l) => `
        <li class="location">
          <span class="location__icon" aria-hidden="true"><i class="fa-solid ${l.icon}"></i></span>
          <div><p class="location__name">${esc(l.name)}</p><p class="muted small">${esc(l.address)}</p>
          <p class="small"><i class="fa-regular fa-clock" aria-hidden="true"></i> ${esc(l.hours)}</p></div>
        </li>`).join('');
      body = `
        <div class="pay-box">
          <p class="pay-box__label">Kode Pembayaran</p>
          <div class="pay-box__code">
            <span class="mono" id="pay-code">${groupBy(payRef, 4)}</span>
            <button type="button" class="btn btn--soft btn--sm" data-copy="${payRef}"><i class="fa-regular fa-copy" aria-hidden="true"></i> Salin</button>
          </div>
          <div class="pay-box__row"><span>Total pembayaran</span><strong>${Fmt.rp(order.total)}</strong></div>
          <div class="pay-box__row"><span>Berlaku hingga</span><strong>${Fmt.dateTime(expire)}</strong></div>
        </div>
        <p class="note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> Tunjukkan kode ini kepada petugas teller/kasir dan sebutkan pembayaran <b>Lunasin</b>.</p>
        <h3 class="section-title">Lokasi Pembayaran</h3>
        <ul class="locations">${locs}</ul>`;
    }

    Modal.update({ title, body, footer });
    $('#co-back').addEventListener('click', renderSelect);
    $('#co-done').addEventListener('click', process);
    $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy)));
    if (method === 'qris') startQris();
  }

  /** Render QR + jalankan countdown 5 menit */
  function startQris() {
    const box = $('#qris-code');
    box.innerHTML = '';
    const payload = `00020101021226LUNASIN${payRef}5303360540${order.total}5802ID5907LUNASIN6007JAKARTA6304${randomDigits(4)}`;
    if (window.QRCode) {
      new QRCode(box, { text: payload, width: 196, height: 196, colorDark: '#0c3d38', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    } else {
      box.innerHTML = fallbackQR(); // jika CDN gagal dimuat (offline)
    }
    $('#qris-expired').hidden = true;
    $('#co-done').disabled = false;

    let remaining = QRIS_SECONDS;
    const timerEl = $('#qris-timer');
    const bar = $('#qris-progress');
    const tick = () => {
      const m = String(Math.floor(remaining / 60)).padStart(2, '0');
      const s = String(remaining % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${s}`;
      bar.style.width = `${(remaining / QRIS_SECONDS) * 100}%`;
      $('#qris-countdown').classList.toggle('is-warning', remaining <= 60);
      if (remaining === 60) Toast.show('Sisa waktu pembayaran QRIS 1 menit.', 'warning');
      if (remaining <= 0) {
        clearInterval(qrTimer);
        $('#qris-expired').hidden = false;
        $('#co-done').disabled = true;
        Toast.show('Kode QRIS kedaluwarsa. Silakan buat QR baru.', 'warning');
        $('#qris-renew').addEventListener('click', () => {
          payRef = `QR${Date.now().toString(36).toUpperCase()}${randomCode(4)}`;
          startQris();
        }, { once: true });
      }
      remaining -= 1;
    };
    clearInterval(qrTimer);
    tick();
    qrTimer = setInterval(tick, 1000);
  }

  /** QR tiruan (SVG) untuk mode offline */
  function fallbackQR() {
    const n = 25;
    let cells = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const finder = (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
        if (finder) {
          const lx = x > n - 8 ? x - (n - 7) : x;
          const ly = y > n - 8 ? y - (n - 7) : y;
          const ring = lx === 0 || ly === 0 || lx === 6 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
          if (ring) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
        } else if (Math.random() > 0.55) {
          cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" width="196" height="196" fill="#0c3d38" shape-rendering="crispEdges">${cells}</svg>`;
  }

  /* ---------------- Langkah 3: memproses ---------------- */
  async function process() {
    if (busy) return;
    busy = true;
    cleanup();
    Modal.update({
      title: 'Memproses Pembayaran',
      dismissible: false,
      body: `<div class="processing" role="status" aria-live="polite">
               <span class="spinner spinner--lg" aria-hidden="true"></span>
               <p class="processing__title">Memproses pembayaran...</p>
               <p class="muted">Mohon tunggu dan jangan tutup halaman ini.</p>
             </div>`,
      footer: '',
    });
    await fakeApi(1200, 1800);

    const m = METHODS.find((x) => x.key === method);
    const bank = DATA.banks.find((b) => b.key === bankKey);
    const tx = {
      id: `LNS${Date.now().toString().slice(-9)}${randomDigits(3)}`,
      date: new Date().toISOString(),
      category: order.category,
      title: order.title,
      subtitle: order.subtitle || '',
      customerId: order.customerId,
      customerName: order.customerName,
      details: order.details,
      amount: order.amount,
      adminFee: order.adminFee,
      total: order.total,
      method,
      methodLabel: method === 'va' ? `${m.name} ${bank.name}` : m.name,
      payRef: method === 'saldo' ? `SALDO-${randomDigits(8)}` : payRef,
      status: 'success',
    };

    if (method === 'saldo') Store.set({ balance: Store.get().balance - order.total });
    Store.markPaid(order.paidKeys);
    Store.addTransaction(tx);
    busy = false;
    if (typeof order.onSuccess === 'function') order.onSuccess(tx);
    renderSuccess(tx);
    Toast.show(`Pembayaran ${tx.title} sebesar ${Fmt.rp(tx.total)} berhasil.`, 'success', 'Pembayaran berhasil');
  }

  /* ---------------- Langkah 4: berhasil + struk ---------------- */
  function renderSuccess(tx) {
    Modal.update({
      title: 'Pembayaran Berhasil',
      dismissible: true,
      body: `<div class="success-hero">
               <span class="success-check" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></span>
               <p class="success-hero__title">Transaksi berhasil!</p>
               <p class="muted">Bukti pembayaran tersimpan di menu Riwayat.</p>
             </div>
             ${Receipt.html(tx)}`,
      footer: Receipt.actionsHTML(),
    });
    Receipt.bindActions(tx);
  }

  return { open };
})();

/* ==========================================================================
   Receipt — struk: tampilan HTML, cetak (window.print), dan PDF (jsPDF)
   ========================================================================== */
const Receipt = (() => {
  function html(tx) {
    const cat = DATA.categories[tx.category];
    const rows = [
      ['No. Transaksi', `<span class="mono">${esc(tx.id)}</span>`],
      ['Tanggal', esc(Fmt.dateTime(tx.date))],
      ['Layanan', esc(cat ? cat.label : tx.category)],
      ...tx.details.map(([k, v]) => [k, esc(v)]),
      ['Metode', esc(tx.methodLabel)],
      ['Ref. Pembayaran', `<span class="mono">${esc(tx.payRef)}</span>`],
    ];
    return `
      <article class="receipt" aria-label="Struk pembayaran">
        <header class="receipt__head">
          <div class="brand brand--receipt"><svg class="brand__logo" aria-hidden="true"><use href="#logo"/></svg><span>Lunasin</span></div>
          <span class="badge badge--success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Berhasil</span>
        </header>
        <p class="receipt__label">Bukti Pembayaran</p>
        <p class="receipt__title">${esc(tx.title)}</p>
        <p class="receipt__amount">${Fmt.rp(tx.total)}</p>
        <div class="receipt__divider" aria-hidden="true"></div>
        ${kvList(rows, 'kv--receipt')}
        <div class="receipt__divider" aria-hidden="true"></div>
        ${kvList([['Subtotal', Fmt.rp(tx.amount)], ['Biaya admin', Fmt.rp(tx.adminFee)], ['Total', `<strong>${Fmt.rp(tx.total)}</strong>`]], 'kv--receipt')}
        <p class="receipt__foot">Simpan struk ini sebagai bukti pembayaran yang sah.<br>Transaksi simulasi — tidak ada uang sungguhan.</p>
      </article>`;
  }

  const actionsHTML = () => `
    <button type="button" class="btn btn--ghost" id="rc-print"><i class="fa-solid fa-print" aria-hidden="true"></i> Cetak</button>
    <button type="button" class="btn btn--soft" id="rc-pdf"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Unduh PDF</button>
    <button type="button" class="btn btn--primary" id="rc-close">Selesai</button>`;

  function bindActions(tx) {
    $('#rc-print').addEventListener('click', () => print(tx));
    $('#rc-pdf').addEventListener('click', () => pdf(tx));
    $('#rc-close').addEventListener('click', () => Modal.close());
  }

  /** Tampilkan struk lama (dari riwayat) di modal */
  function show(tx) {
    Modal.open({ title: 'Detail Transaksi', body: html(tx), footer: actionsHTML(), size: 'md' });
    bindActions(tx);
  }

  /** Cetak: salin struk ke #print-area, CSS @media print menyembunyikan sisanya */
  function print(tx) {
    $('#print-area').innerHTML = html(tx);
    window.print();
  }

  /** Buat PDF struk ukuran kertas thermal 80 mm menggunakan jsPDF */
  function pdf(tx) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      Toast.show('Library PDF belum termuat (periksa koneksi internet). Gunakan tombol Cetak → Simpan sebagai PDF.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const cat = DATA.categories[tx.category];
    const rows = [
      ['No. Transaksi', tx.id],
      ['Tanggal', Fmt.dateTime(tx.date)],
      ['Layanan', cat ? cat.label : tx.category],
      ...tx.details,
      ['Metode', tx.methodLabel],
      ['Ref. Bayar', tx.payRef],
    ];
    const W = 80;
    const M = 6;

    // Gambar ke dokumen; dipanggil 2x: ukur tinggi, lalu gambar sungguhan
    const draw = (doc) => {
      let y = 10;
      doc.setFillColor(13, 138, 121);
      doc.roundedRect(M, y - 5, 7, 7, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      doc.text('L', M + 2.4, y);
      doc.setTextColor(16, 32, 29); doc.setFontSize(12);
      doc.text('Lunasin', M + 9, y);
      doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(21, 146, 74);
      doc.text('BERHASIL', W - M, y, { align: 'right' });
      y += 8;
      doc.setTextColor(107, 125, 121); doc.setFontSize(7.5);
      doc.text('BUKTI PEMBAYARAN', W / 2, y, { align: 'center' });
      y += 5;
      doc.setTextColor(16, 32, 29); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
      const titleLines = doc.splitTextToSize(tx.title, W - 2 * M);
      doc.text(titleLines, W / 2, y, { align: 'center' });
      y += titleLines.length * 4 + 3;
      doc.setFontSize(16);
      doc.text(Fmt.rp(tx.total), W / 2, y, { align: 'center' });
      y += 5;
      const dashed = () => { doc.setLineDashPattern([1, 1], 0); doc.setDrawColor(180); doc.line(M, y, W - M, y); y += 5; };
      dashed();
      doc.setFontSize(7.5);
      const kv = (k, v, bold = false) => {
        doc.setFont('helvetica', 'normal'); doc.setTextColor(107, 125, 121);
        doc.text(String(k), M, y);
        doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setTextColor(16, 32, 29);
        const lines = doc.splitTextToSize(String(v), 40);
        doc.text(lines, W - M, y, { align: 'right' });
        y += Math.max(1, lines.length) * 3.6 + 1.2;
      };
      rows.forEach(([k, v]) => kv(k, v));
      y += 1;
      dashed();
      kv('Subtotal', Fmt.rp(tx.amount));
      kv('Biaya admin', Fmt.rp(tx.adminFee));
      doc.setFontSize(9);
      kv('TOTAL', Fmt.rp(tx.total), true);
      y += 3;
      doc.setFontSize(6.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(107, 125, 121);
      doc.text('Simpan struk ini sebagai bukti pembayaran yang sah.', W / 2, y, { align: 'center' });
      y += 3.5;
      doc.text('Transaksi simulasi - tidak ada uang sungguhan.', W / 2, y, { align: 'center' });
      return y + 8;
    };

    const height = draw(new jsPDF({ unit: 'mm', format: [W, 400] }));
    const doc = new jsPDF({ unit: 'mm', format: [W, Math.max(100, height)] });
    draw(doc);
    doc.save(`Struk-Lunasin-${tx.id}.pdf`);
    Toast.show('Struk PDF berhasil diunduh.', 'success');
  }

  return { html, show, print, pdf, actionsHTML, bindActions };
})();
