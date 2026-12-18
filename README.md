# Lunasin — Bayar Tagihan & Isi Pulsa

> Aplikasi web **frontend** yang mensimulasikan pembayaran tagihan rutin (Listrik PLN, PDAM, Internet, Seminar/Event), **cicilan biaya kuliah/SPP**, serta pengisian **pulsa & paket data**. Berjalan sepenuhnya di sisi klien: tanpa backend, dan data disimpan di `localStorage`.

| | |
|---|---|
| **Tugas** | Pemrograman Web 2 — Frontend Development (View Layer) · Project UAS |
| **Nama** | Abdul Rachman |
| **NIM** | 211011402097 |
| **Fokus tampilan** | Desktop (NIM ganjil), tetap responsif di tablet & mobile |
| **Link demo** | https://omangs007.github.io/PemrogramanWeb2-ProjectUAS-AplikasiWebPembayaran-Lunasin/ |
| **Repository** | https://github.com/omangs007/PemrogramanWeb2-ProjectUAS-AplikasiWebPembayaran-Lunasin |
| **Video tutorial (YouTube)** | _isi link video ≤ 5 menit_ |

> ⚠️ Semua transaksi hanya **simulasi**. Tidak ada uang sungguhan, dan nomor VA/QRIS tidak dapat dipakai untuk membayar.

---

## Cara Menjalankan

**Cara tercepat:** buka [link demo GitHub Pages](https://omangs007.github.io/PemrogramanWeb2-ProjectUAS-AplikasiWebPembayaran-Lunasin/).

Atau jalankan secara lokal:

1. Unduh / clone folder proyek ini.
2. **Buka `index.html` langsung di browser** (Chrome, Edge, Firefox). Tidak perlu instalasi atau server.
3. Koneksi internet dibutuhkan untuk memuat font, ikon, dan library dari CDN (QRCode, jsPDF, Chart.js). Tanpa internet, aplikasi tetap berjalan dengan fallback (QR tiruan, cetak via `window.print()`).

Opsional, jalankan dengan server lokal:
```bash
python -m http.server 8000   # lalu buka http://localhost:8000
```

## Data Uji Coba

| Layanan | Nomor | Keterangan |
|---|---|---|
| PLN | `123456789012`, `547700129934`, `86012345678` | Belum lunas |
| PLN | `532100448811`, `141234567890` | Lewat jatuh tempo + denda |
| PLN | `520011223344` | **Sudah lunas** (uji edge case) |
| PDAM | `10203040`, `20011987` (denda), `30500721` (lunas) | |
| Internet | `1122334455`, `1234567890` (denda), `9988776655` (lunas) | |
| Seminar | `SEMTECH2026`, `WEBDEV01`, `UXCONF27A` (lunas) | Alfanumerik |
| NIM | `202310370001`, `202410210045`, `202210150123` | 6–8 cicilan per semester |
| Kode Tagihan | `986248962486438` (UTS, Semester 20252), `986248960000105` | 15 digit |
| Nomor HP | `0812…` Telkomsel, `0857…` Indosat, `0817…` XL, `0896…` Tri, `0881…` Smartfren, `0831…` Axis | Provider terdeteksi otomatis |

Data uji coba juga ditampilkan di halaman **Beranda** dan sebagai *chip* yang bisa diklik di setiap form.

## Fitur yang Diimplementasikan

### Section utama (SPA, hash routing)
- [x] **Beranda**: saldo simulasi (bisa disembunyikan & diisi ulang), statistik bulan ini, akses cepat 8 layanan, carousel promo (auto-slide, swipe, keyboard), transaksi terakhir, data uji coba.
- [x] **Bayar Tagihan**: tab PLN / PDAM / Internet / Seminar.
- [x] **Biaya Kuliah / SPP**: cari via NIM atau Kode Tagihan.
- [x] **Pulsa & Paket Data**: 6 provider.
- [x] **Riwayat Transaksi**: tabel, filter, statistik & grafik.
- [x] *Opsional:* **Profil** (fake login), **Bantuan/FAQ**, **Dark/Light mode**.

### A. Tagihan umum
- Validasi real-time dan saat submit: 8–12 karakter, angka saja (Seminar boleh alfanumerik).
- Tombol **Cek Tagihan** dengan *skeleton loading* (simulasi API 800–1500 ms).
- Hasil: nama, alamat/periode, rincian tambahan (daya, pemakaian, dll.), tagihan pokok, denda, biaya admin, total, jatuh tempo + badge "lewat X hari".
- Tagihan berstatus **lunas** tidak bisa dibayar ulang (tombol dinonaktifkan + notifikasi).

### Metode pembayaran (dipakai semua layanan)
- **Virtual Account**: pilih bank (BCA, BNI, Mandiri, BRI), nomor VA unik 16 digit, tombol salin, batas waktu 24 jam, instruksi ATM / m-Banking / Internet Banking.
- **QRIS**: QR code asli via `qrcode.js`, **countdown 5 menit** + progress bar, peringatan 1 menit terakhir, status kedaluwarsa + tombol buat QR baru.
- **Bayar di Teller / Kasir**: kode pembayaran unik, batas waktu, daftar lokasi sesuai kategori.
- **Saldo Lunasin** (bonus): potong saldo langsung, otomatis nonaktif bila saldo kurang.
- Klik bayar **tanpa memilih metode** → pesan error, animasi *shake*, dan toast.
- Loading "Memproses pembayaran…" → animasi sukses → **struk** → **Cetak** (`window.print()` + `@media print`) atau **Unduh PDF** (jsPDF, format kertas thermal 80 mm).
- Transaksi tersimpan ke `localStorage`, status tagihan berubah menjadi lunas.

### B. Biaya Kuliah / SPP (fitur unggulan)
- Validasi NIM 12 digit; NIM tidak terdaftar ditangani dengan pesan khusus.
- Kartu mahasiswa: prodi, angkatan, semester, dan **progres pelunasan**.
- Tabel cicilan (6–8 item): No, Deskripsi, Kode, Jatuh Tempo, Jumlah, Status, Checkbox.
- Pilih beberapa cicilan sekaligus, ada opsi **Pilih semua** (dengan status *indeterminate*), dan baris bisa diklik.
- **Total dihitung otomatis** di *sticky pay bar*.
- **Input Kode Tagihan** 15 digit menampilkan detail, misalnya `986248962486438 | Tagihan UTS | Semester 20252 | Belum Lunas`.

### C. Pulsa & Paket Data
- Grid 6 provider dengan logo: Telkomsel, Indosat Ooredoo, XL Axiata, Tri, Smartfren, Axis.
- Validasi nomor HP (10–13 digit, diawali 08); awalan `+62`/`62` otomatis diubah ke `0`.
- **Deteksi provider otomatis** dari prefix nomor.
- Nominal Rp10.000–Rp200.000 + **nominal custom** (min Rp5.000, maks Rp1.000.000, kelipatan Rp1.000).
- 4 paket data populer per provider.
- **Preview** sebelum bayar: nomor tujuan, provider, produk, harga.

### Fitur pendukung
| Fitur | Implementasi |
|---|---|
| Responsive | Mobile-first, CSS Grid + Flexbox, breakpoint 640/1024/1280 px. Sidebar di desktop, bottom nav + bottom-sheet modal di mobile; tabel berubah jadi kartu di layar kecil |
| Validasi form | `addEventListener` + regex, real-time setelah input disentuh, pesan error kustom, `aria-invalid` |
| Konten dinamis | Template literal + `innerHTML` (dengan escape HTML), `createElement` |
| State | Objek `Store` + `localStorage` (riwayat, status lunas, saldo, user, tema) |
| Notifikasi | Toast buatan sendiri (sukses/error/info/peringatan) dengan progress bar |
| Loading | Spinner di tombol, skeleton screen, layar proses pembayaran |
| Modal | Modal kustom: focus trap, `Esc`, fokus kembali ke pemicu, dialog konfirmasi |
| Riwayat | Pencarian, filter layanan/metode/periode, **Chart.js** (donat + tren 6 bulan), ekspor CSV, hapus riwayat (dengan konfirmasi) |
| Cetak struk | `window.print()` + `@media print` dan jsPDF |

### Aksesibilitas
HTML semantik (`header`, `nav`, `main`, `section`, `dl`, `table` + `caption`), skip link, `aria-live` untuk hasil dan notifikasi, pola **WAI-ARIA tabs** (navigasi panah/Home/End), `role="dialog"` + focus trap, `role="switch"`, label pada setiap input, fokus terlihat, serta dukungan `prefers-reduced-motion` dan `prefers-color-scheme`.

### Edge case yang ditangani
- NIM / nomor pelanggan / kode tagihan tidak terdaftar
- Membayar tagihan yang sudah lunas
- Nomor HP tidak valid (prefix, panjang, provider tidak dikenal)
- Klik bayar tanpa memilih metode, atau tanpa memilih cicilan
- Saldo tidak cukup
- QRIS kedaluwarsa
- Hapus riwayat transaksi (dengan konfirmasi) & reset data demo
- CDN gagal dimuat (fallback QR & cetak)

## Struktur Proyek

```
├── index.html          # Markup semua section (SPA)
├── css/
│   └── style.css       # Design token, tema gelap, layout responsif, komponen, print
├── js/
│   ├── data.js         # Data dummy: tagihan, SPP, provider, bank, promo, FAQ
│   ├── utils.js        # Helper DOM, format, validasi, Store (localStorage), Toast, Modal
│   ├── payment.js      # Alur checkout (VA/QRIS/Teller/Saldo) + struk, cetak, PDF
│   ├── bills.js        # Section Bayar Tagihan
│   ├── spp.js          # Section Biaya Kuliah / SPP
│   ├── pulsa.js        # Section Pulsa & Paket Data
│   ├── history.js      # Section Riwayat + Chart.js + CSV
│   └── app.js          # Router, tema, Beranda, Profil, Bantuan, bootstrap
└── screenshots/        # Tangkapan layar desktop & mobile
```

## Teknologi
- HTML5, CSS3 (Custom Properties, Grid, Flexbox, `:has()`, `color-mix()`), Vanilla JavaScript ES6+
- CDN: [Font Awesome 6](https://fontawesome.com), [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), [qrcode.js](https://github.com/davidshimjs/qrcodejs), [jsPDF](https://github.com/parallax/jsPDF), [Chart.js](https://www.chartjs.org)

## Screenshot

### Desktop
| Beranda | Bayar Tagihan |
|---|---|
| ![Beranda](screenshots/desktop-beranda.png) | ![Tagihan](screenshots/desktop-tagihan.png) |
| **Pembayaran QRIS** | **Struk** |
| ![QRIS](screenshots/desktop-qris.png) | ![Struk](screenshots/desktop-struk.png) |
| **Biaya Kuliah** | **Riwayat** |
| ![SPP](screenshots/desktop-spp.png) | ![Riwayat](screenshots/desktop-riwayat.png) |

### Mobile
| Beranda | Tagihan | SPP | Checkout | Mode Gelap |
|---|---|---|---|---|
| ![](screenshots/mobile-beranda.png) | ![](screenshots/mobile-tagihan.png) | ![](screenshots/mobile-spp.png) | ![](screenshots/mobile-checkout.png) | ![](screenshots/mobile-dark.png) |
