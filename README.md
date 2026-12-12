# POS Kasir Toko Lion Cirebon (Vercel + Google Sheets API)

Aplikasi kasir POS responsif (Laptop & HP), mendukung cetak Bluetooth ke printer thermal **Panda PRJ-S8D** via **RawBT**, dengan **Frontend** siap deploy ke **Vercel** / **VS Code Live Server**, dan **Backend + Database** di **Google Sheets + Google Apps Script**.

## Struktur File
* `index.html`, `styles.css`, `app.js` — Website POS (di-push ke GitHub & di-deploy ke **Vercel**, juga bisa langsung dibuka di **VS Code Live Server**).
* `Code.gs` & `appsscript.json` — Backend JSON API yang ditaruh di **Google Apps Script** (terhubung ke 4 tab Google Sheets: `Menu_Stock`, `Transaksi`, `Config`, `Users`).

---

## Cara Setup & Deploy (2 Langkah)

### Langkah 1 — Pasang Backend API di Google Apps Script
1. Buka [script.google.com](https://script.google.com) (atau dari Google Sheets: **Ekstensi > Apps Script**).
2. Cukup pakai **1 file saja (`Kode.gs` / `Code.gs`)** — hapus file HTML lama jika masih ada di project Apps Script.
3. Copy-paste seluruh isi **`Code.gs`** dari folder ini lalu simpan (`Ctrl + S`).
4. Pilih fungsi **`setupTokoLion`** di toolbar atas → klik **`▶ Jalankan`** → izinkan akses Google Sheets. Link Google Sheets database Anda akan muncul di Log eksekusi.
5. Klik **`Terapkan` > `Deployment baru` > `Aplikasi web`**:
   * **Jalankan sebagai:** `Saya`
   * **Yang memiliki akses:** `Siapa saja`
6. Klik **`Terapkan`**, lalu **salin URL Web App (`https://script.google.com/macros/s/.../exec`)**.

### Langkah 2 — Jalankan di Live Server & Deploy ke Vercel
1. **Opsi Permanen (Direkomendasikan sebelum push ke GitHub/Vercel):**
   Buka `app.js` baris ke-5, tempel URL `/exec` tadi ke `DEFAULT_API_URL`:
   ```js
   const DEFAULT_API_URL = 'https://script.google.com/macros/s/XXXX/exec';
   ```
   *(Atau bisa juga langsung ditempel lewat tombol **"Atur"** di layar Login website).*
2. **Test Lokal (Live Server):** Klik kanan `index.html` di VS Code → **Open with Live Server**.
3. **Deploy ke Vercel (Domain Sendiri):**
   * Push folder ini (`index.html`, `styles.css`, `app.js`) ke GitHub.
   * Import repository di [vercel.com](https://vercel.com) → Framework Preset: **Other** → klik **Deploy**.
   * Website kasir langsung aktif di `https://nama-project.vercel.app` (dan bisa disambung ke domain custom di **Settings > Domains**).

## Akun Default Awal
* **Owner (Super Admin):** `1111`
* **Kepala Toko:** `2222`
* **Kasir 1:** `1234`
* **Passcode Tab Penjualan:** `2222` | **Passcode Tab Config:** `9999`
