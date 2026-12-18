/* ==========================================================================
   history.js — Section "Riwayat Transaksi"
   Tabel histori dari localStorage + filter + statistik (Chart.js)
   + ekspor CSV + hapus riwayat.
   ========================================================================== */
'use strict';

const HistoryView = (() => {
  const els = {};
  const charts = { cat: null, month: null };

  function init() {
    els.body = $('#history-body');
    els.empty = $('#history-empty');
    els.tableWrap = $('#history-table-wrap');
    els.count = $('#history-count');
    els.stats = $('#history-stats');
    els.search = $('#f-search');
    els.cat = $('#f-cat');
    els.method = $('#f-method');
    els.period = $('#f-period');

    // Isi opsi filter dari data
    const cats = ['pln', 'pdam', 'internet', 'seminar', 'spp', 'pulsa', 'data'];
    els.cat.innerHTML = '<option value="">Semua layanan</option>' +
      cats.map((k) => `<option value="${k}">${DATA.categories[k].label}</option>`).join('');
    els.method.innerHTML = '<option value="">Semua metode</option>' +
      METHODS.map((m) => `<option value="${m.key}">${m.name}</option>`).join('');

    [els.cat, els.method, els.period].forEach((s) => s.addEventListener('change', renderTable));
    let t;
    els.search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(renderTable, 200); });
    $('#f-reset').addEventListener('click', () => {
      els.search.value = ''; els.cat.value = ''; els.method.value = ''; els.period.value = '';
      renderTable();
    });
    $('#btn-clear').addEventListener('click', clearHistory);
    $('#btn-export').addEventListener('click', exportCsv);

    // Delegasi klik untuk tombol "Struk"
    els.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tx]');
      if (!btn) return;
      const tx = Store.get().transactions.find((x) => x.id === btn.dataset.tx);
      if (tx) Receipt.show(tx);
    });
  }

  function render() {
    renderStats();
    renderCharts();
    renderTable();
  }

  /** Transaksi setelah filter diterapkan */
  function filtered() {
    const q = els.search.value.trim().toLowerCase();
    const cat = els.cat.value;
    const method = els.method.value;
    const period = Number(els.period.value || 0);
    const since = period ? Date.now() - period * 86400000 : 0;
    return Store.get().transactions.filter((tx) => {
      if (cat && tx.category !== cat) return false;
      if (method && tx.method !== method) return false;
      if (since && new Date(tx.date).getTime() < since) return false;
      if (q) {
        const hay = `${tx.id} ${tx.title} ${tx.customerId} ${tx.customerName} ${tx.methodLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderStats() {
    const txs = Store.get().transactions;
    const total = txs.reduce((a, t) => a + t.total, 0);
    const now = new Date();
    const thisMonth = txs.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const byCat = {};
    txs.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.total; });
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];

    const stat = (icon, label, value, tone) => `
      <article class="stat stat--${tone}">
        <span class="stat__icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
        <p class="stat__label">${label}</p><p class="stat__value">${value}</p>
      </article>`;
    els.stats.innerHTML =
      stat('fa-sack-dollar', 'Total pengeluaran', Fmt.rp(total), 'teal') +
      stat('fa-receipt', 'Jumlah transaksi', Fmt.num(txs.length), 'indigo') +
      stat('fa-calendar-check', 'Bulan ini', Fmt.rp(thisMonth.reduce((a, t) => a + t.total, 0)), 'amber') +
      stat('fa-crown', 'Terbanyak', top ? DATA.categories[top[0]].label : '—', 'pink');
  }

  /** Grafik pengeluaran: donat per kategori + batang 6 bulan terakhir */
  function renderCharts() {
    const wrap = $('#chart-wrap');
    const txs = Store.get().transactions;
    if (!window.Chart || !txs.length) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    const css = getComputedStyle(document.documentElement);
    const textColor = css.getPropertyValue('--muted').trim();
    const gridColor = css.getPropertyValue('--border').trim();

    // Donat per kategori
    const byCat = {};
    txs.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.total; });
    const catKeys = Object.keys(byCat);
    charts.cat?.destroy();
    charts.cat = new Chart($('#chart-category'), {
      type: 'doughnut',
      data: {
        labels: catKeys.map((k) => DATA.categories[k].label),
        datasets: [{ data: catKeys.map((k) => byCat[k]), backgroundColor: catKeys.map((k) => DATA.categories[k].color), borderWidth: 0, hoverOffset: 6 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, usePointStyle: true, boxWidth: 8, padding: 14, font: { family: 'Plus Jakarta Sans' } } },
          tooltip: { callbacks: { label: (c) => ` ${c.label}: ${Fmt.rp(c.parsed)}` } },
        },
      },
    });

    // Batang 6 bulan terakhir
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString('id-ID', { month: 'short' }) });
    }
    const sums = months.map(({ y, m }) => txs
      .filter((t) => { const d = new Date(t.date); return d.getFullYear() === y && d.getMonth() === m; })
      .reduce((a, t) => a + t.total, 0));
    charts.month?.destroy();
    charts.month = new Chart($('#chart-month'), {
      type: 'bar',
      data: {
        labels: months.map((x) => x.label),
        datasets: [{ label: 'Pengeluaran', data: sums, backgroundColor: '#13a892', borderRadius: 8, maxBarThickness: 36 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${Fmt.rp(c.parsed.y)}` } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor } },
          y: { grid: { color: gridColor }, border: { display: false },
               ticks: { color: textColor, callback: (v) => (v >= 1e6 ? `${v / 1e6} jt` : v >= 1e3 ? `${v / 1e3} rb` : v) } },
        },
      },
    });
  }

  function renderTable() {
    const all = Store.get().transactions;
    const list = filtered();
    $('#btn-clear').disabled = !all.length;
    $('#btn-export').disabled = !all.length;

    if (!all.length) {
      els.tableWrap.hidden = true;
      els.empty.hidden = false;
      els.empty.innerHTML = emptyState({
        icon: 'fa-clock-rotate-left', title: 'Belum ada transaksi',
        text: 'Transaksi yang berhasil akan tersimpan otomatis di sini.',
        action: '<a class="btn btn--primary" href="#tagihan"><i class="fa-solid fa-plus" aria-hidden="true"></i> Bayar Tagihan Pertama</a>',
      });
      els.count.textContent = '';
      return;
    }
    els.count.textContent = `Menampilkan ${list.length} dari ${all.length} transaksi`;
    if (!list.length) {
      els.tableWrap.hidden = true;
      els.empty.hidden = false;
      els.empty.innerHTML = emptyState({ icon: 'fa-filter-circle-xmark', title: 'Tidak ada hasil', text: 'Tidak ada transaksi yang cocok dengan filter. Coba ubah kata kunci atau filter.' });
      return;
    }
    els.tableWrap.hidden = false;
    els.empty.hidden = true;
    els.body.innerHTML = list.map((tx) => `
      <tr>
        <td data-label="Tanggal"><span class="nowrap">${Fmt.dateShort(tx.date)}</span><span class="muted small block">${Fmt.time(tx.date)}</span></td>
        <td data-label="Layanan" class="col-service">
          <div class="service-cell">${catIcon(tx.category, 'cat-icon--sm')}
            <div><p class="service-cell__title">${esc(tx.title)}</p><p class="muted small mono">${esc(tx.id)}</p></div>
          </div>
        </td>
        <td data-label="ID / Nomor" class="mono col-id">${esc(tx.customerId)}</td>
        <td data-label="Metode">${esc(tx.methodLabel)}</td>
        <td data-label="Total" class="num"><strong>${Fmt.rp(tx.total)}</strong></td>
        <td data-label="Status" class="col-status"><span class="badge badge--success">Berhasil</span></td>
        <td class="col-action"><button type="button" class="btn btn--soft btn--sm" data-tx="${tx.id}" aria-label="Lihat struk ${esc(tx.id)}"><i class="fa-solid fa-receipt" aria-hidden="true"></i> Struk</button></td>
      </tr>`).join('');
  }

  async function clearHistory() {
    if (!Store.get().transactions.length) { Toast.show('Riwayat sudah kosong.', 'info'); return; }
    const ok = await Modal.confirm({
      title: 'Hapus semua riwayat?',
      message: 'Seluruh riwayat transaksi akan dihapus permanen dari perangkat ini. Status lunas tagihan tetap tersimpan.',
      confirmText: 'Ya, hapus', danger: true, icon: 'fa-trash-can',
    });
    if (!ok) return;
    Store.clearHistory();
    render();
    Toast.show('Riwayat transaksi berhasil dihapus.', 'success');
  }

  function exportCsv() {
    const list = filtered();
    if (!list.length) { Toast.show('Tidak ada data untuk diekspor.', 'info'); return; }
    const head = ['No Transaksi', 'Tanggal', 'Layanan', 'Keterangan', 'ID/Nomor', 'Metode', 'Total'];
    const rows = list.map((t) => [t.id, Fmt.dateTime(t.date), DATA.categories[t.category].label, t.title, t.customerId, t.methodLabel, t.total]);
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `riwayat-lunasin-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    Toast.show(`${list.length} transaksi diekspor ke CSV.`, 'success');
  }

  return { init, render };
})();
