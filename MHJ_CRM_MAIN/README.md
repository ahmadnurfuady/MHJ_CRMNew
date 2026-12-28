# SiapCRM — Web (Vue 3 + Vite)

Satu source code untuk beberapa klien (white-label). Klien dipilih lewat **mode** Vite, dan setiap mode membaca file env-nya sendiri:

| Klien | File env | Dev | Build |
|---|---|---|---|
| MHJ | `.env` | `npm run dev` | `npm run build` |
| IDM | `.env.idm` | `npm run dev:idm` | `npm run build:idm` |

Node yang dibutuhkan: `^20.19.0` atau `>=22.12.0`.

## Menjalankan

```bash
npm install

# MHJ
npm run dev

# IDM
npm run dev:idm
```

Pertama kali menjalankan IDM, salin dulu contoh env-nya: `cp .env.idm.example .env.idm`, lalu isi nilainya.

> **Warna masih MHJ saat `dev:idm`?** MHJ dan IDM sama-sama berjalan di `localhost`, jadi pengaturan tampilan yang tersimpan di browser ikut terbawa. Buka DevTools, pilih **Application**, lalu **Local Storage**, dan hapus `primary_color`, `secondary_color`, dan `font_family`. Cara lain, pakai jendela incognito.

## Build & deploy

```bash
npm run build       # MHJ  -> dist/
npm run build:idm   # IDM  -> dist/
```

Untuk Docker, mode dipilih lewat `BUILD_MODE`:

```bash
docker build -t <registry>/vuemhjcrm:<versi> .
docker build --build-arg BUILD_MODE=idm -t <registry>/vueidmcrm:<versi> .
```

> File `.env` dan `.env.idm` ikut di-copy ke image saat build, jadi pastikan isinya sudah benar sebelum build.

## Isi file env

### Server & layanan

| Kunci | Keterangan |
|---|---|
| `VITE_API_BASE_URL` | URL backend (siapcrmapi) klien |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | Browser API key Google Maps |
| `VITE_FIREBASE_*`, `VITE_FCM_TOKEN_ENDPOINT` | Firebase web app klien, untuk push notification |

### Branding & tema

Semua kunci di bawah ini opsional. Kunci yang tidak diisi memakai nilai MHJ.

| Kunci | Contoh (IDM) | Keterangan |
|---|---|---|
| `VITE_APP_NAME` | `IDM CRM` | Judul tab, footer, judul halaman |
| `VITE_BRAND_SHORT` | `IDM` | Teks "Promo IDM", "Ditanggung IDM", dan lainnya |
| `VITE_COMPANY_NAME` | `PT ...` | Judul tab browser |
| `VITE_BRAND_LOGO_DIR` | `brand/idm` | Folder logo di `public/images/` |
| `VITE_BRAND_PRIMARY` | `"#041DDA"` | Warna utama |
| `VITE_BRAND_SECONDARY` | `"#F30300"` | Warna aksen |
| `VITE_BRAND_BACKGROUND` | `"#FFFFFF"` | Latar card |
| `VITE_BRAND_BORDER` | `"#E2E6E9"` | Warna border |
| `VITE_BRAND_TEXT_MUTED` | `"#9A9A9A"` | Teks keterangan |
| `VITE_BRAND_FONT` | `Plus Jakarta Sans` | Salah satu dari: Plus Jakarta Sans, Montserrat, Inter, Poppins, Roboto |
| `VITE_BRAND_BUTTON_RADIUS` | `15` | Radius tombol, dalam px |
| `VITE_BRAND_CARD_RADIUS` | `12` | Radius card, dalam px |

> ⚠️ **Kode warna wajib diberi tanda kutip:** `VITE_BRAND_PRIMARY="#041DDA"`. Tanpa kutip, nilai yang diawali `#` dianggap komentar sehingga warnanya kosong.

### Logo

Folder `public/images/<VITE_BRAND_LOGO_DIR>/` harus berisi file dengan nama yang sama seperti di `public/images/logo/`: `logo.png`, `logo_dark.png`, `logo-white.png`, `logo-icon.png`, `logo-icon-white.png`, `logo-rounded.png`. Tambahkan juga `favicon.png` dan `favicon.ico` untuk favicon klien.

## Menambah klien baru

1. Salin `.env.idm.example` menjadi `.env.<klien>`, lalu isi nilainya.
2. Taruh logo klien di `public/images/brand/<klien>/`.
3. Tambahkan script `dev:<klien>` dan `build:<klien>` di `package.json`, mengikuti contoh IDM.

## Untuk developer

- Konfigurasi brand ada di `src/config/brand.ts`. Gunakan `brand.appName`, `brand.shortName`, dan seterusnya. Jangan menulis "MHJ" langsung di kode.
- Di CSS, gunakan `var(--app-primary)`, `var(--border-subtle)`, `var(--text-muted)`, dan seterusnya. Jangan menulis kode hex warna brand langsung.
- Pemeriksaan tipe: `npm run type-check`.
