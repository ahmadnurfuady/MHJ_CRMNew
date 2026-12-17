# Filter Peta Cakupan & Daftar Faskes — disamakan web & APK (17 Des 2026)

Filter di **Peta Cakupan** dan **daftar Faskes** sekarang sama di web (Vue) dan APK (Flutter): isi filter, sumber pilihan (lookup), dan urutannya.

## Wajib dijalankan di database (SSMS)

| File | Perubahan |
|---|---|
| `database/sql/sp_view_hospitalmap.sql` | Parameter baru (CSV, kosong = tanpa filter): `@provinsi`, `@kota`, `@jenis_rs`, `@tipe_rs`, `@penyelenggara`, `@tipe_marketing`, `@status_peluang`, `@installed_base`. Kolom output baru: `kode_cabang`, `nama_cabang`, `jenis_rs`, `tipe_rs`, `penyelenggara`, `tipe_marketing`, `nama_tipe_marketing`. |
| `database/sql/sp_view_listhospital.sql` | Parameter baru `@tipe_marketing` (KodeTipeMarketing) dan `@jenis_rs` (m_JenisRS.Nama). `@grading` tetap ada untuk APK lama & chip cepat. |

Sebelum SP dijalankan, aplikasi tetap jalan: peta jatuh ke panggilan lama (filter cabang saja), daftar Faskes hanya mengirim parameter baru bila filternya dipakai.

## Endpoint

| Endpoint | Keterangan |
|---|---|
| `GET /dashboard/hospital-map` | Menerima filter di atas sebagai query (CSV). Urgensi, Divisi, User Tim tetap disaring di FE/APK. |
| `GET /dashboard/hospital-map/filters` | **Baru.** Pilihan filter peta: `cabang`, `provinsi` (ikut `?cabang=`), `kota` (ikut `?provinsi=`), `jenis_rs`, `tipe_rs`, `tipe_marketing`, `penyelenggara`, `installed_base`, `status_peluang`. |
| `GET /company` | Tambahan query `tipe_marketing`, `jenis_rs`. |
| `GET /company/filters` | Tambahan kunci `tipe_marketing`, `jenis_rs`. |

Kode: `DashboardController@hospitalMap`, `DashboardController@hospitalmapfilters`, `CompanyController@index`, `CompanyController@faskesfilters`.

## Urutan filter (web & APK)

1. Status Peluang
2. Status Kepemilikan Alat
3. Urgensi Kunjungan / Usia Pembelian
4. Tipe Marketing *(menggantikan Grading)*
5. Jenis Faskes
6. Tipe Rumah Sakit
7. Penyelenggara
8. Cabang
9. Provinsi
10. Kota / Kabupaten

Peta menambah **Divisi** dan **Nama User Tim** (lookup `/project/ownercandidates`). Daftar Faskes menambah **Urutkan** di akhir.

## Catatan

- Status Kepemilikan Alat belum bermakna: jumlah alat terpasang masih 0 di SP (tabel installed base belum ada).
- Setiap perubahan filter harus diterapkan di web **dan** APK.

## File web yang berubah

- `src/module/dashboard/manager/HospitalCoverageMap.vue` — filter peta ke server, lookup dari `/dashboard/hospital-map/filters`, User Tim dari `/project/ownercandidates`.
- `src/services/analyticsService.ts` — `fetchHospitalMap(mode, userIds, filters)`.
- `src/module/rumahSakit/ContactDetails.vue`, `src/store/contact.ts`, `src/types/api.ts` — filter Faskes (Tipe Marketing, Jenis Faskes, urutan).

Padanan di APK: `lib/screens/hospital_map_screen.dart`, `lib/screens/hospital_screens.dart`.
