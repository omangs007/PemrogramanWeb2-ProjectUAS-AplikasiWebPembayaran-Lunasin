/* ==========================================================================
   data.js — Data simulasi (dummy) aplikasi Lunasin
   --------------------------------------------------------------------------
   Semua data di file ini HANYA simulasi. Tidak ada API / database sungguhan.
   Tanggal jatuh tempo dihitung relatif terhadap hari ini supaya data selalu
   terlihat "segar" kapan pun aplikasi dibuka.
   ========================================================================== */
'use strict';

const DATA = (() => {
  const TODAY = new Date();

  /** Tanggal ISO (YYYY-MM-DD) dengan selisih n hari dari hari ini */
  const dayOffset = (n) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };

  /** Label periode bulan, mis. "November 2026" (offset dalam bulan) */
  const monthLabel = (offset = -1) => {
    const d = new Date(TODAY.getFullYear(), TODAY.getMonth() + offset, 1);
    return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  };

  /* ------------------------------------------------------------------------
     Kategori layanan — dipakai untuk label, ikon, warna, dan aturan validasi
     ------------------------------------------------------------------------ */
  const categories = {
    pln: {
      key: 'pln', label: 'Listrik PLN', short: 'PLN', icon: 'fa-bolt', color: '#f59e0b',
      idLabel: 'Nomor Pelanggan / ID Meter', placeholder: 'Contoh: 123456789012',
      hint: '8–12 digit angka, tertera di struk atau meteran listrik.',
      pattern: /^\d{8,12}$/, alnum: false, adminFee: 2500,
      desc: 'Tagihan listrik pascabayar',
    },
    pdam: {
      key: 'pdam', label: 'Air PDAM', short: 'PDAM', icon: 'fa-droplet', color: '#0ea5e9',
      idLabel: 'Nomor Sambungan PDAM', placeholder: 'Contoh: 10203040',
      hint: '8–12 digit angka, tertera di rekening air bulanan.',
      pattern: /^\d{8,12}$/, alnum: false, adminFee: 2500,
      desc: 'Tagihan air bulanan',
    },
    internet: {
      key: 'internet', label: 'Internet & TV', short: 'Internet', icon: 'fa-wifi', color: '#8b5cf6',
      idLabel: 'ID Pelanggan Internet', placeholder: 'Contoh: 1122334455',
      hint: '8–12 digit angka, cek di email tagihan bulanan.',
      pattern: /^\d{8,12}$/, alnum: false, adminFee: 2500,
      desc: 'Internet rumah & TV kabel',
    },
    seminar: {
      key: 'seminar', label: 'Seminar & Event', short: 'Seminar', icon: 'fa-ticket', color: '#ec4899',
      idLabel: 'Kode Booking / No. Referensi', placeholder: 'Contoh: SEMTECH2026',
      hint: '8–12 karakter huruf dan/atau angka.',
      pattern: /^[A-Za-z0-9]{8,12}$/, alnum: true, adminFee: 2000,
      desc: 'Tiket seminar, workshop & konferensi',
    },
    spp: { key: 'spp', label: 'Biaya Kuliah', short: 'SPP', icon: 'fa-graduation-cap', color: '#0d9488', adminFee: 2500 },
    pulsa: { key: 'pulsa', label: 'Pulsa', short: 'Pulsa', icon: 'fa-mobile-screen-button', color: '#22c55e', adminFee: 0 },
    data: { key: 'data', label: 'Paket Data', short: 'Data', icon: 'fa-signal', color: '#6366f1', adminFee: 0 },
  };

  /* ------------------------------------------------------------------------
     Tagihan umum. Kunci objek = nomor pelanggan / kode referensi.
     status: 'unpaid' | 'paid' (tagihan berstatus 'paid' dipakai untuk
     menguji edge case "membayar tagihan yang sudah lunas").
     ------------------------------------------------------------------------ */
  const bills = {
    pln: {
      '123456789012': {
        name: 'Budi Santoso', address: 'Jl. Merdeka No. 12, Bandung', period: monthLabel(-1),
        amount: 312500, penalty: 0, dueDate: dayOffset(7), status: 'unpaid',
        extra: [['Tarif / Daya', 'R1 / 1.300 VA'], ['Stand Meter', '12.450 – 12.668'], ['Pemakaian', '218 kWh']],
      },
      '532100448811': {
        name: 'Siti Rahmawati', address: 'Perum Griya Asri Blok C3, Bekasi', period: monthLabel(-1),
        amount: 587400, penalty: 5000, dueDate: dayOffset(-6), status: 'unpaid',
        extra: [['Tarif / Daya', 'R1 / 2.200 VA'], ['Stand Meter', '30.112 – 30.498'], ['Pemakaian', '386 kWh']],
      },
      '547700129934': {
        name: 'Andi Wijaya', address: 'Jl. Diponegoro No. 45, Surabaya', period: monthLabel(-1),
        amount: 162300, penalty: 0, dueDate: dayOffset(3), status: 'unpaid',
        extra: [['Tarif / Daya', 'R1 / 900 VA'], ['Stand Meter', '8.020 – 8.140'], ['Pemakaian', '120 kWh']],
      },
      '141234567890': {
        name: 'Dewi Lestari', address: 'Jl. Kaliurang Km 7, Sleman', period: monthLabel(-1),
        amount: 1045800, penalty: 10000, dueDate: dayOffset(-10), status: 'unpaid',
        extra: [['Tarif / Daya', 'R2 / 3.500 VA'], ['Stand Meter', '51.300 – 51.912'], ['Pemakaian', '612 kWh']],
      },
      '520011223344': {
        name: 'Rudi Hartono', address: 'Jl. Ahmad Yani No. 88, Semarang', period: monthLabel(-1),
        amount: 287650, penalty: 0, dueDate: dayOffset(12), status: 'paid',
        extra: [['Tarif / Daya', 'R1 / 1.300 VA'], ['Stand Meter', '22.010 – 22.211'], ['Pemakaian', '201 kWh']],
      },
      '86012345678': {
        name: 'Rina Marlina', address: 'Jl. Pettarani No. 5, Makassar', period: monthLabel(-1),
        amount: 68900, penalty: 0, dueDate: dayOffset(9), status: 'unpaid',
        extra: [['Tarif / Daya', 'R1 / 450 VA'], ['Stand Meter', '4.410 – 4.508'], ['Pemakaian', '98 kWh']],
      },
    },
    pdam: {
      '10203040': {
        name: 'Hendra Gunawan', address: 'Jl. Pemuda No. 21, Jakarta Timur', period: monthLabel(-1),
        amount: 186000, penalty: 0, dueDate: dayOffset(5), status: 'unpaid',
        extra: [['Golongan', 'Rumah Tangga 2'], ['Pemakaian', '24 m³']],
      },
      '20011987': {
        name: 'Maya Sari', address: 'Jl. Pandanaran No. 3, Semarang', period: monthLabel(-1),
        amount: 298500, penalty: 15000, dueDate: dayOffset(-4), status: 'unpaid',
        extra: [['Golongan', 'Rumah Tangga 3'], ['Pemakaian', '41 m³']],
      },
      '30500721': {
        name: 'Fajar Nugroho', address: 'Jl. Sudirman No. 77, Medan', period: monthLabel(-1),
        amount: 142000, penalty: 0, dueDate: dayOffset(9), status: 'paid',
        extra: [['Golongan', 'Rumah Tangga 1'], ['Pemakaian', '18 m³']],
      },
    },
    internet: {
      '1122334455': {
        name: 'Agus Salim', address: 'Jl. Cendana No. 9, Depok', period: monthLabel(0),
        amount: 385000, penalty: 0, dueDate: dayOffset(6), status: 'unpaid',
        extra: [['Provider', 'NusaNet Fiber'], ['Paket', 'Fiber 50 Mbps + TV']],
      },
      '1234567890': {
        name: 'Lina Kusuma', address: 'Apartemen Taman Sari Tw. B/1203, Jakarta Barat', period: monthLabel(0),
        amount: 525000, penalty: 25000, dueDate: dayOffset(-3), status: 'unpaid',
        extra: [['Provider', 'Lintas Optik'], ['Paket', 'Fiber 100 Mbps']],
      },
      '9988776655': {
        name: 'Yoga Pratama', address: 'Jl. Gajah Mada No. 14, Malang', period: monthLabel(0),
        amount: 275000, penalty: 0, dueDate: dayOffset(10), status: 'paid',
        extra: [['Provider', 'NusaNet Fiber'], ['Paket', 'Home 30 Mbps']],
      },
    },
    seminar: {
      'SEMTECH2026': {
        name: 'Rizky Ramadhan', address: 'Aula Utama Kampus Terpadu, Yogyakarta', period: 'Seminar Nasional Teknologi AI',
        amount: 150000, penalty: 0, dueDate: dayOffset(4), status: 'unpaid',
        extra: [['Acara', 'Seminar Nasional Teknologi AI 2026'], ['Tanggal Acara', dayOffset(14)], ['Kategori Tiket', 'Mahasiswa']],
      },
      'WEBDEV01': {
        name: 'Nadia Putri', address: 'Coworking Space Ruang Tumbuh, Bandung', period: 'Workshop Web Development Modern',
        amount: 250000, penalty: 0, dueDate: dayOffset(2), status: 'unpaid',
        extra: [['Acara', 'Workshop Web Development Modern'], ['Tanggal Acara', dayOffset(9)], ['Kategori Tiket', 'Reguler']],
      },
      'UXCONF27A': {
        name: 'Bagas Saputra', address: 'Balai Kartini, Jakarta Selatan', period: 'Konferensi UX Nusantara',
        amount: 350000, penalty: 0, dueDate: dayOffset(6), status: 'paid',
        extra: [['Acara', 'Konferensi UX Nusantara'], ['Tanggal Acara', dayOffset(21)], ['Kategori Tiket', 'Early Bird']],
      },
    },
  };

  /* ------------------------------------------------------------------------
     Biaya kuliah / SPP. Kunci = NIM (12 digit). Setiap cicilan punya
     kode tagihan unik 15 digit yang juga bisa dicari langsung.
     ------------------------------------------------------------------------ */
  const sppItem = (code, type, desc, amount, status, due) =>
    ({ code, type, desc, amount, status, dueDate: dayOffset(due) });

  const spp = {
    '202310370001': {
      name: 'Ahmad Fauzi', faculty: 'Fakultas Ilmu Komputer', program: 'S1 Teknik Informatika', year: 2023,
      semester: '20261', semesterLabel: 'Ganjil 2026/2027',
      items: [
        sppItem('986248960000101', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', 2500000, 'paid', -80),
        sppItem('986248960000102', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', 2500000, 'paid', -50),
        sppItem('986248960000103', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', 2500000, 'unpaid', 5),
        sppItem('986248960000104', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-4', 2500000, 'unpaid', 35),
        sppItem('986248960000105', 'UTS', 'Tagihan Ujian Tengah Semester (UTS)', 350000, 'unpaid', 3),
        sppItem('986248960000106', 'UAS', 'Tagihan Ujian Akhir Semester (UAS)', 350000, 'unpaid', 40),
        sppItem('986248960000107', 'PRAKTIKUM', 'Biaya Praktikum Laboratorium Jaringan', 450000, 'unpaid', 14),
        sppItem('986248960000108', 'KEMAHASISWAAN', 'Dana Kegiatan Kemahasiswaan', 150000, 'paid', -80),
      ],
    },
    '202410210045': {
      name: 'Putri Ayu Lestari', faculty: 'Fakultas Ilmu Komputer', program: 'S1 Sistem Informasi', year: 2024,
      semester: '20261', semesterLabel: 'Ganjil 2026/2027',
      items: [
        sppItem('986248960000201', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', 2250000, 'paid', -80),
        sppItem('986248960000202', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', 2250000, 'unpaid', -2),
        sppItem('986248960000203', 'SPP', 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', 2250000, 'unpaid', 28),
        sppItem('986248960000204', 'UTS', 'Tagihan Ujian Tengah Semester (UTS)', 300000, 'unpaid', 3),
        sppItem('986248960000205', 'UAS', 'Tagihan Ujian Akhir Semester (UAS)', 300000, 'unpaid', 40),
        sppItem('986248960000206', 'PRAKTIKUM', 'Biaya Praktikum Basis Data', 400000, 'unpaid', 14),
        sppItem('986248960000207', 'KKN', 'Biaya Kuliah Kerja Nyata (KKN)', 1200000, 'unpaid', 60),
      ],
    },
    '202210150123': {
      name: 'Dimas Arya Nugraha', faculty: 'Fakultas Ekonomi & Bisnis', program: 'S1 Manajemen', year: 2022,
      semester: '20252', semesterLabel: 'Genap 2025/2026',
      items: [
        sppItem('986248962486431', 'SPP', 'SPP Semester Genap 2025/2026 - Cicilan ke-1', 2750000, 'paid', -120),
        sppItem('986248962486432', 'SPP', 'SPP Semester Genap 2025/2026 - Cicilan ke-2', 2750000, 'paid', -90),
        sppItem('986248962486433', 'SPP', 'SPP Semester Genap 2025/2026 - Cicilan ke-3', 2750000, 'unpaid', -10),
        sppItem('986248962486438', 'UTS', 'Tagihan Ujian Tengah Semester (UTS)', 400000, 'unpaid', -5),
        sppItem('986248962486439', 'UAS', 'Tagihan Ujian Akhir Semester (UAS)', 400000, 'unpaid', 20),
        sppItem('986248962486440', 'SKRIPSI', 'Biaya Bimbingan Skripsi', 1500000, 'unpaid', 30),
      ],
    },
  };

  /* ------------------------------------------------------------------------
     Provider seluler + mapping prefix nomor HP (4 digit pertama)
     ------------------------------------------------------------------------ */
  const providers = [
    { key: 'telkomsel', name: 'Telkomsel', logo: 'tsel', color: '#e11d48', fg: '#fff',
      prefixes: ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'], priceFactor: 1.1 },
    { key: 'indosat', name: 'Indosat Ooredoo', logo: 'IM3', color: '#facc15', fg: '#1f1a00',
      prefixes: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'], priceFactor: 1.0 },
    { key: 'xl', name: 'XL Axiata', logo: 'XL', color: '#1d4ed8', fg: '#fff',
      prefixes: ['0817', '0818', '0819', '0859', '0877', '0878'], priceFactor: 1.0 },
    { key: 'tri', name: 'Tri (3)', logo: '3', color: '#1f2937', fg: '#fff',
      prefixes: ['0895', '0896', '0897', '0898', '0899'], priceFactor: 0.9 },
    { key: 'smartfren', name: 'Smartfren', logo: 'SF', color: '#db2777', fg: '#fff',
      prefixes: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'], priceFactor: 0.9 },
    { key: 'axis', name: 'Axis', logo: 'AXIS', color: '#7c3aed', fg: '#fff',
      prefixes: ['0831', '0832', '0833', '0838'], priceFactor: 0.85 },
  ];

  /** Nominal pulsa standar */
  const pulsaNominals = [10000, 25000, 50000, 100000, 200000];

  /** Harga jual pulsa = nominal + margin kecil (simulasi) */
  const pulsaPrice = (nominal) => nominal + (nominal >= 100000 ? 2000 : 1500);

  /** Paket data dasar — harga disesuaikan per provider lewat priceFactor */
  const basePackages = [
    { id: 'harian', name: 'Harian Kilat', quota: '2 GB', days: 1, base: 7000, note: 'Kuota utama 24 jam' },
    { id: 'mingguan', name: 'Mingguan Hemat', quota: '7 GB', days: 7, base: 25000, note: 'Termasuk 2 GB aplikasi chat' },
    { id: 'bulanan', name: 'Bulanan Combo', quota: '25 GB', days: 30, base: 75000, note: 'Kuota + 100 menit telepon' },
    { id: 'jumbo', name: 'Jumbo Streaming', quota: '60 GB', days: 30, base: 135000, note: 'Termasuk 20 GB video streaming' },
  ];
  const packagesFor = (providerKey) => {
    const p = providers.find((x) => x.key === providerKey);
    if (!p) return [];
    return basePackages.map((b) => ({
      ...b,
      id: `${providerKey}-${b.id}`,
      price: Math.round((b.base * p.priceFactor) / 500) * 500,
    }));
  };

  /* ------------------------------------------------------------------------
     Bank untuk Virtual Account
     ------------------------------------------------------------------------ */
  const banks = [
    { key: 'bca', name: 'BCA', prefix: '39010', color: '#0060af' },
    { key: 'bni', name: 'BNI', prefix: '88080', color: '#f15a23' },
    { key: 'mandiri', name: 'Mandiri', prefix: '89608', color: '#003d79' },
    { key: 'bri', name: 'BRI', prefix: '26215', color: '#00529c' },
  ];

  /* ------------------------------------------------------------------------
     Lokasi pembayaran teller / kasir (simulasi)
     ------------------------------------------------------------------------ */
  const tellerCommon = [
    { name: 'Kantor Pos Indonesia', address: 'Seluruh kantor pos di Indonesia', hours: 'Senin–Sabtu, 08.00–15.00', icon: 'fa-envelope' },
    { name: 'Gerai Minimarket Mitra', address: 'Ribuan gerai minimarket mitra di seluruh Indonesia', hours: 'Setiap hari, 24 jam (gerai tertentu)', icon: 'fa-store' },
  ];
  const tellerByCategory = {
    pln: [{ name: 'Kantor Layanan PLN UP3 Kota', address: 'Jl. Asia Afrika No. 63, Bandung', hours: 'Senin–Jumat, 08.00–15.00', icon: 'fa-bolt' }],
    pdam: [{ name: 'Loket Pelayanan PDAM Tirta Kota', address: 'Jl. Pemuda No. 1, Jakarta Timur', hours: 'Senin–Jumat, 08.00–14.00', icon: 'fa-droplet' }],
    internet: [{ name: 'Gerai Layanan Pelanggan Internet', address: 'Mal Kota Kasablanka Lt. 2, Jakarta', hours: 'Setiap hari, 10.00–21.00', icon: 'fa-wifi' }],
    seminar: [{ name: 'Sekretariat Panitia Acara', address: 'Gedung Serbaguna Kampus Lt. 1', hours: 'Senin–Jumat, 09.00–16.00', icon: 'fa-ticket' }],
    spp: [{ name: 'Loket Keuangan Kampus', address: 'Gedung Rektorat Lt. 1, Kampus Terpadu', hours: 'Senin–Jumat, 08.00–15.00', icon: 'fa-building-columns' }],
    pulsa: [], data: [],
  };
  const tellerLocations = (cat) => [...(tellerByCategory[cat] || []), ...tellerCommon];

  /* ------------------------------------------------------------------------
     Promo banner beranda
     ------------------------------------------------------------------------ */
  const promos = [
    { title: 'Cashback 20% Bayar Listrik', text: 'Maks. Rp15.000 untuk pembayaran PLN via QRIS. Berlaku sampai akhir bulan.',
      cta: 'Bayar Listrik', href: '#tagihan/pln', icon: 'fa-bolt', tone: 'amber' },
    { title: 'Cicil SPP Tanpa Antre', text: 'Pilih beberapa cicilan sekaligus, bayar dalam satu transaksi.',
      cta: 'Cek Tagihan Kuliah', href: '#spp', icon: 'fa-graduation-cap', tone: 'teal' },
    { title: 'Paket Data Mulai Rp6.000', text: 'Kuota harian hingga paket jumbo streaming dari 6 provider.',
      cta: 'Lihat Paket', href: '#pulsa/data', icon: 'fa-signal', tone: 'indigo' },
  ];

  /* ------------------------------------------------------------------------
     FAQ
     ------------------------------------------------------------------------ */
  const faqs = [
    { q: 'Apakah transaksi di Lunasin menggunakan uang sungguhan?',
      a: 'Tidak. Lunasin adalah aplikasi simulasi untuk keperluan pembelajaran. Semua tagihan, saldo, nomor Virtual Account, dan QRIS hanyalah data dummy.' },
    { q: 'Metode pembayaran apa saja yang tersedia?',
      a: 'Virtual Account (BCA, BNI, Mandiri, BRI), QRIS dengan batas waktu 5 menit, Bayar di Teller/Kasir menggunakan kode pembayaran, serta Saldo Lunasin.' },
    { q: 'Bagaimana cara membayar beberapa cicilan kuliah sekaligus?',
      a: 'Buka menu Biaya Kuliah, masukkan NIM 12 digit, lalu centang cicilan yang ingin dibayar. Total akan dihitung otomatis sebelum Anda melanjutkan ke pembayaran.' },
    { q: 'Kenapa tagihan saya tidak bisa dibayar?',
      a: 'Tagihan yang sudah berstatus Lunas tidak dapat dibayar ulang. Pastikan juga nomor pelanggan sudah benar dan terdaftar.' },
    { q: 'Di mana data transaksi saya disimpan?',
      a: 'Seluruh data tersimpan di localStorage browser Anda. Data akan hilang jika Anda menghapus riwayat, mereset data demo, atau membersihkan data browser.' },
    { q: 'Bagaimana cara mencetak atau mengunduh struk?',
      a: 'Setelah pembayaran berhasil, tekan tombol "Cetak" untuk mencetak struk atau "Unduh PDF" untuk menyimpannya. Struk lama juga bisa dibuka dari menu Riwayat.' },
  ];

  return {
    TODAY, categories, bills, spp, providers, pulsaNominals, pulsaPrice, packagesFor,
    banks, tellerLocations, promos, faqs,
  };
})();
