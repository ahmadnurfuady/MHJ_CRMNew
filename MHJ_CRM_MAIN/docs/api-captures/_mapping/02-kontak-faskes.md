# Sub-Agent 2 — Kontak & Faskes UI → API Mapping

Semua endpoint di-resolve lewat `src/api/index.ts` (`api.get`, `api.getbydata`, `api.post`) terhadap `BASE_API_URL` (`https://mhjcrmapi.siapsoft.com/api` secara default, atau `.../api/dev` saat `VITE_APP_DEVELOPMENT=true`). Nama endpoint di tabel di bawah ditulis relatif terhadap `/api` (mis. `GET contact` = `GET /api/contact`).

Routes yang masuk scope agen ini:

- `/crmAdmin/contacts` (`Contacts.vue` → `module/contacts/ContactDetails.vue`)
- Contact "Tambah" modal (`module/contacts/AddContactModal.vue`)
- Contact "Edit" modal (`module/contacts/EditContactForm.vue`, dirender oleh `ContactDetailPage.vue`)
- `/crmAdmin/contacts?detail=<id>` (`pages/contacts/ContactDetailPage.vue` → `module/contacts/GeneralDetails.vue`)
- `/crmAdmin/hospitals` (`RumahSakit.vue` → `module/rumahSakit/ContactDetails.vue`)
- Faskes "Tambah" modal (`module/rumahSakit/AddContactModal.vue`)
- Faskes filter dropdown (cabang/provinsi/kota cascading)
- `/crmAdmin/hospitals?detail=<id>` (`pages/rumahSakit/RumahSakitDetail.vue`)
- `/crmAdmin/companies` — hanya redirect ke `/crmAdmin/hospitals` (router `index.ts:636-642`).

---

## /crmAdmin/contacts — Contact list

### Capture plan
1. Login lalu navigasi ke `/crmAdmin/contacts`.
2. Komponen `Contacts.vue` memanggil `contactStore.setScope('contact')` + `resetListFilters('contact')` lalu `contactStore.initStore()` di `onMounted` → memicu `fetchAllRemoteContacts()`.
3. Komponen `ContactDetails.vue` memanggil `loadFilterUsers()` → `GET contact/stafflook` untuk dropdown filter staf.
4. Playwright: tunggu selector `.contact-table tbody tr` (atau `.contact-table-state`) sebelum snapshot. Untuk uji filter staf, klik `.contact-filter__trigger`.

### Blocks

1. **Header title "Kontak" + total kontak**
   - Selector: `.contact-title-group h5` / `.contact-total`
   - Method & endpoint: `GET contact` via `api.getbydata(CONTACT_ENDPOINT, …)` (`store/contact.ts:924 & 963`); nilai `total` disusun lokal dari `contactApi.items.length`.
   - Params: `page`, `search`, `subordinate_ids` (CSV filter staf), plus `per_page` saat halaman > 1 (lihat `fetchRemoteContacts` dan `fetchAllRemoteContacts`).
   - Response data mapping: `response.data.contacts[]` (fallback root via `extractList`) → setelah fetch semua halaman diringkas jadi jumlah di `contactTotal = filteredContact.value.length` (template `ContactDetails.vue:566, :6`).

2. **Search box "Cari kontak"**
   - Selector: `#contact-search-input` (template `ContactDetails.vue:21`). Debounce 350ms di watcher `searchQuery`.
   - Method & endpoint: `GET contact`
   - Params: `search=<query>`; `page` default kosong (BE pakai default-nya); `subordinate_ids` CSV jika filter staf aktif.
   - Response mapping: `response.data.contacts[]` → setelah `fetchAllRemoteContacts` dipanggil ulang, `contactApi.items` direbuild → `filteredContact` render ke tabel.

3. **Filter staf (dropdown "Filter kontak")**
   - Selector: `.contact-filter`, trigger `.contact-filter__trigger`; list `.contact-filter__card`; tombol apply `.contact-filter__btn` (Terapkan) di `ContactDetails.vue:43-128`.
   - Method & endpoint:
     - Open dropdown → `GET contact/stafflook` (`store/contact.ts:1020`).
     - Apply → `GET contact` dengan `subordinate_ids` (CSV, `applySubordinateFilter` → `fetchAllRemoteContacts`).
   - Params untuk `stafflook`: none; untuk apply: `subordinate_ids=<id1,id2,...>`.
   - Response mapping staff:
     - `response.data[]` (array langsung) → `row.id | value | id_owner`, `row.name | label | nm_owner`, `row.nama_jabatan | jabatan_alias`, `row.nama_cabang` → `FilterUser` (`ContactDetails.vue:447-460`).
   - Response mapping list filtered: sama dengan Block #1/#2.

4. **Tombol "Tambah Kontak Baru"**
   - Selector: `.add-contact-header-button` (`ContactDetails.vue:132`), visible if `canAddContact` (menu permission).
   - Method & endpoint: Tidak langsung memanggil API; membuka modal via `contactStore.openContactModal()`. API hanya terpanggil saat modal dibuka (lihat section "Contact — Tambah Modal").
   - Params: —
   - Response mapping: —

5. **Tabel kolom "Nama" (avatar + email/masking)**
   - Selector: `.contact-table td.entity-detail-cell` (`ContactDetails.vue:191-235`).
   - Method & endpoint: `GET contact` (sumber list) — field berasal dari `sp_view_listcontact` yang di-wrap controller.
   - Params: lihat Block #1.
   - Response mapping (per row via `normalizeApiContact`, `store/contact.ts:309-412`):
     - `first_name` → `firstName` (header name)
     - `last_name` → `lastName`
     - `gender` → avatar color + initial
     - `email` → sub-label ("Email belum tersedia" bila kosong atau `is_own_contact=false` tampil badge "Email disembunyikan")
     - `is_own_contact` → `Contact.isOwnContact` (bool/0|1/"true") untuk masking (`ContactDetails.vue:692`).

6. **Tabel kolom "Faskes"**
   - Selector: `td[data-label="Faskes"]` (template `ContactDetails.vue:236-246`).
   - Method & endpoint: `GET contact` (sama list). Tambahan: bila `company` kosong tapi `companyId` ada, `hydrateContactCompanyNames` memanggil `GET company/fetchcompanybyid` per ID (`store/contact.ts:748, hospital.ts:367-429`).
   - Params: company lookup `id=<companyId>`.
   - Response mapping:
     - CSV `company_ids` → `Contact.companyIds[]`
     - Array `company_names[]` atau `companies[].{name|company_name}` → `Contact.companyNames[]` → label = `companyNames.join(", ")` (fallback `company_name` / company fetched by id).

7. **Tabel kolom "Jabatan" + badge peluang inline**
   - Selector: `td[data-label="Jabatan"]` (`ContactDetails.vue:247-263`).
   - Method & endpoint: `GET contact` (sumber list).
   - Params: lihat Block #1.
   - Response mapping: `job_title` → `jobTitle`; `total_peluang` → `Contact.totalPeluang` (badge jumlah peluang, `contactPeluangCount`).

8. **Tabel kolom "Dibuat Oleh"**
   - Selector: `td[data-label="Dibuat Oleh"]` (`ContactDetails.vue:264-271`).
   - Method & endpoint: `GET contact`.
   - Response mapping: salah satu dari `owner_name | created_by_name | createdby_name | input_by_name | penanggung_jawab | leader_name | username | owner` → `Contact.owner`.

9. **Tabel kolom "Peluang" (badge "N Peluang")**
   - Selector: `td[data-label="Peluang"]` (`ContactDetails.vue:272-283`).
   - Method & endpoint: `GET contact` (langsung dari `sp_view_listcontact`, no secondary call).
   - Response mapping: `total_peluang` → `Contact.totalPeluang`.

10. **Tabel kolom "Aktivitas"**
    - Selector: `td[data-label="Aktivitas"]` (`ContactDetails.vue:284-292`).
    - Method & endpoint: `GET contact`.
    - Response mapping: `last_activity_text | aktifitas_terakhir | last_activity | last_activity_name | latest_activity | activity_name | activity` → `Contact.lastActivity`.

11. **Tabel kolom "Terakhir Interaksi"**
    - Selector: `td[data-label="Terakhir Interaksi"]` (`ContactDetails.vue:293-305`).
    - Method & endpoint: `GET contact`.
    - Response mapping: `last_contacted_at | last_contact_at | last_activity_at | last_visit_at | contacted_at | updated_at` → `Contact.lastContactedAt`.

12. **Row action "Lihat Detail"**
    - Selector: `.contact-table td[data-label="Detail"] .detail-button` (`ContactDetails.vue:306-315`).
    - Method & endpoint: Routing lokal → `router.push({ path: routes.App.Contacts, query: { detail: <remoteId> } })` (`ContactDetails.vue:804-807`). Trigger request detail di route berikutnya (section Contact detail).
    - Response mapping: —

13. **Pagination (Sebelumnya / halaman / Berikutnya)**
    - Selector: `.pagination-actions` (`ContactDetails.vue:348-389`). Pagination di FE murni (`changeContactPage` hanya mengubah `currentContactPage` lokal; dataset sudah di-load penuh via `fetchAllRemoteContacts`).
    - Method & endpoint: `GET contact` (page 1..N, dipanggil berurutan di `fetchAllRemoteContacts` `store/contact.ts:955`).
    - Params per iterasi: `page=<n>`, `search`, `subordinate_ids`.
    - Response mapping: array `contacts[]` tiap halaman digabung, `meta.total/meta.lastPage` disinkronkan ke `contactApi.pagination`.

14. **Permission masking (badge "Email disembunyikan" / "Disembunyikan")**
    - Selector: `.contact-sensitive-badge` (`ContactDetails.vue:222-231`). Juga di detail (`GeneralDetails.vue:196-199, 243-247`).
    - Method & endpoint: `GET contact` — flag berasal dari BE.
    - Response mapping: `is_own_contact` (`Contact.isOwnContact`), `is_subordinate`, dan nested `permissions.{can_edit,can_delete,can_view_sensitive_data}` → `Contact.permissions` (`store/contact.ts:410-456`).

---

## Contact — Tambah modal (state: modal open, empty form)

### Capture plan
1. Berada di `/crmAdmin/contacts`.
2. Klik `.add-contact-header-button` (butuh permission `tambah`). Alternatif: buka `/crmAdmin/contacts?add=1` — `Contacts.vue:49-51` otomatis memicu `openContactModal`.
3. `AddContactModal.vue onMounted` (`AddContactModal.vue:536-548`) menjalankan `Promise.allSettled` untuk: `projectStore.fetchProjectLookups()` (jika kosong), `fetchContactLookups()`, `fetchContactSources()` (jika kosong), `fetchContactStatuses()` (jika kosong), `loadRegions()` (master data).
4. Playwright: tunggu `#contact-first-name` lalu assert dropdown Provinsi/Kota, Faskes, Peluang, Sumber terisi.

### Blocks

1. **Section identitas (Nama Depan / Nama Belakang / Jabatan / Email)**
   - Selector: `#contact-first-name`, `#contact-last-name`, `#contact-job-title`, `#contact-email` (`AddContactModal.vue:13-54`).
   - Method & endpoint: tidak ada fetch khusus untuk input-nya; submit → `POST contact/input` (lihat block #11).
   - Response mapping: —

2. **Section nomor telepon (list)**
   - Selector: `#contact-phone-0`, `#contact-phone-<index>` + tombol tambah `.mhj-form-add-button` (`AddContactModal.vue:63-102`).
   - Method & endpoint: —; divalidasi via `indonesianMobilePhoneError`.
   - Response mapping: —

3. **Section alamat Google Maps (search + GPS + peta)**
   - Selector: `#contact-map-address`, list `.address-suggestions .address-suggestion-item` (`AddContactModal.vue:110-260`).
   - Method & endpoint: External `searchAddress` (`services/geocoding.ts`) — bukan BE Laravel. Tidak dimodelkan di sini.
   - Params: query text + user location dari `useUserLocation`.
   - Response mapping: `AddressSearchResult.{latitude, longitude, province, city}` → `contactForm.mapAddress/latitude/longitude/province/city` (via `setLocationRegions`).

4. **Dropdown Provinsi**
   - Selector: `Select` terikat `contactState.contactForm.province` (`AddContactModal.vue:277-287`); options dari composable `useCompanyRegions.provinceOptions`.
   - Method & endpoint: `GET master-data/provinsi` (`composable/useCompanyRegions.ts:226`).
   - Params: none.
   - Response mapping: `response.data[]` (array langsung melalui `extractList`) per row mapped via `pickId`/`pickName`:
     - value = `kd_provinsi | id | …` → `Select.value`
     - label = `nm_provinsi | nm_Province | nama | nama_provinsi | …` → `Select.label`
     - Hasil final: `provinceOptions.value = [{value, label}, …]`.

5. **Dropdown Kota/Kabupaten (dependent on Provinsi)**
   - Selector: `Select` terikat `contactState.contactForm.city` (`AddContactModal.vue:290-307`). Disabled sebelum `province.data` terisi.
   - Method & endpoint: `GET master-data/kotakabupaten` (`composable/useCompanyRegions.ts:227`, satu kali load).
   - Params: none (full list; filtering client-side by `nm_provinsi`).
   - Response mapping: tiap row `kotakabupaten` → `nextCityMap[provinceName].push({ value: kd_kota_kabupaten|..., label: nm_kota_kabupaten|nm_city|... })`. Konsumsi: `cityOptionsByProvince[contactForm.province.data]`.

6. **Dropdown Sumber**
   - Selector: `Select` terikat `contactForm.source` (`AddContactModal.vue:308-319`).
   - Method & endpoint: `GET contact/sources` (`store/contact.ts:1225`).
   - Params: none.
   - Response mapping: `extractList(resp.data, ["sources","source"])` → `{value, label}` (via `normalizeOptions`). Fail silent → `contactApi.sources = []` jika 404.

7. **Dropdown Jenis Kelamin**
   - Selector: `Select` terikat `contactForm.gender` (`AddContactModal.vue:320-330`).
   - Method & endpoint: static (dari `core/data/contactCrm.genderOptions`). No API.
   - Response mapping: —

8. **Dropdown Faskes (multiselect)**
   - Selector: `Select` terikat `contactForm.company` (`AddContactModal.vue:333-348`), options dari `contactApi.companyLookup`.
   - Method & endpoint: `GET contact/company` (`store/contact.ts:1172`).
   - Params: none.
   - Response mapping (lookup): `extractList(data, ["companies"])` tiap row:
     - `value | company_id | id | ID` → option.value
     - `label | company_name | name | Company Name` → option.label
     - `address | Address | map_address | mapAddress` → option.address (subtitle)

9. **Dropdown Peluang (multiselect, remote search)**
   - Selector: `Select` terikat `contactForm.project` (`AddContactModal.vue:349-371`); searchable remote.
   - Method & endpoint:
     - Initial load → `GET contact/project?limit=1000` (`store/contact.ts:1174`).
     - On typing / filter → `GET contact/project?search=<q>&company_ids=<csv>&limit=100` (`searchContactProjects`, `store/contact.ts:1143-1147`).
   - Response mapping: `extractList(data, ["projects","deals"])` tiap row:
     - `value | project_id | id | ID` → option.value
     - `label | projects_name | project_name | deal_name` → option.label
     - `company_id` → option.companyId; `company_name/hospital_name/customer_name` + `address` → option.address (subtitle).

10. **Dropdown Owner / Dibuat Oleh (hidden auto-select)**
    - Selector: tidak tampil di form tambah (dipilih otomatis `selectLoggedInOwner`, menggunakan `projectStore.lookups.owner`).
    - Method & endpoint: `projectStore.fetchProjectLookups()` → `GET project/leader` (lihat sub-agent lain; dipicu di `onMounted` modal).
    - Response mapping: `lookups.owner[]` → selected = user login.

11. **Tombol "Simpan" (Save)**
    - Selector: `.modal-footer .btn.btn-primary[type="submit"]` (`AddContactModal.vue:379`).
    - Method & endpoint: `POST contact/input` dengan payload `choice: "i"` + `ContactCrudPayload` (`store/contact.ts:1249 & 1616-1646`).
    - Request payload keys: `choice, company_id, first_name, last_name, job_title, email, status, telephone_1, telephone_2, address, country, province, city, pos_code, kelurahan, gender, project_name, project_id, company_ids[], project_ids[], latitude, longitude, source, created_by`.
    - Response mapping:
      - Cek `ErrorMessage/errorMessage` nested → throw.
      - Ambil row contact dari response (`findContactRecord`) → `id | ID` jadi `createdId`.
      - Setelah sukses, FE otomatis `fetchAllRemoteContacts` ulang (list refresh).

12. **Tombol "Batal"**
    - Selector: `.modal-footer .btn.btn-light` (`AddContactModal.vue:376`).
    - Method & endpoint: — (hanya menutup modal `closeModal`).

13. **Default Status (hidden)**
    - Selector: tidak terlihat; dipilih default dari `contactApi.statuses` (`selectDefaultStatus`).
    - Method & endpoint: `GET contact/status` (`store/contact.ts:1210`).
    - Response mapping: `extractList(data, ["statuses","status"])` → `{value,label}` (via `normalizeOptions`); default `value === "1"`.

---

## Contact — Edit modal (state: prefilled)

### Capture plan
1. Buka `/crmAdmin/contacts?detail=<id>&edit=1` (atau klik tombol Edit di `GeneralDetails`).
2. `ContactDetailPage.vue:153-181` memanggil `contactStore.fetchRemoteContactById(contactId)` → `GET contact/fetchcontactbyid?id=<id>` (`store/contact.ts:1044`).
3. `EditContactForm.vue` menerima data dari `contactState.activeContact` dan memicu lookup yang sama seperti modal Tambah (owners, companies, projects, sources, statuses, regions). BE juga memvalidasi 403 jika bukan pemilik.

### Blocks

1. **Prefill form dari detail kontak**
   - Selector: `#edit-contact-first-name`, `#edit-contact-last-name`, `#edit-contact-job-title`, `#edit-contact-email`, `#edit-contact-phone-<i>`, `#edit-contact-map-address` (`EditContactForm.vue:9-116`).
   - Method & endpoint: `GET contact/fetchcontactbyid?id=<id>`.
   - Params: `id=<remoteId>`.
   - Response mapping (via `normalizeApiContact`): seluruh field kontak (lihat Contact list Block #5-#11 & #14). Tambahan fitur detail:
     - `companies[].{id,name,address}` → `Contact.companies[]`
     - `projects[].{id|project_id, name|project_name|projects_name, company_name, stage_name, amount_value}` → `Contact.projects[]`
     - `permissions.{can_edit,can_delete,can_view_sensitive_data}` → akses UI.

2. **Dropdown Faskes / Peluang / Provinsi / Kota / Sumber (sama seperti Tambah)**
   - Selector & endpoints: identik dengan "Contact — Tambah modal" Block #4-#9.
   - Catatan: response `companies[]` & `projects[]` dari detail dipakai untuk pre-select `selectedItems` (lihat `applySavedContactPayload`).

3. **Tombol "Simpan"**
   - Selector: `.contact-edit-form .btn.btn-primary[type="submit"]` (atau tombol di dalam EditContactForm).
   - Method & endpoint: `POST contact/input` dengan payload `choice: "u", id: <remoteId>, …ContactCrudPayload` (`store/contact.ts:1279`). Setelah sukses, FE memanggil ulang `GET contact/fetchcontactbyid?id=<id>` untuk refresh detail.
   - Request payload: sama dengan Tambah + `id`.
   - Response mapping: `ErrorMessage` / `errorMessage` dicek via `assertStoredProcedureSucceeded`; selain itu response diabaikan (FE pakai detail re-fetch).

4. **Tombol "Hapus" (dari `GeneralDetails`, bukan form edit)**
   - Selector: `.contact-delete-button` (`GeneralDetails.vue:126-141`).
   - Method & endpoint: `POST contact/input` dengan `choice: "d", id: <remoteId>` + full payload (BE memerlukan semua field sebelum eksekusi SP) (`store/contact.ts:1313-1341`).
   - Response mapping: cek `ErrorMessage`; FE menghapus baris lokal.

---

## /crmAdmin/contacts?detail=<id> — Contact detail page

### Capture plan
1. Dari list, klik `.detail-button` sebuah row (`ContactDetails.vue:308`) → URL menjadi `/crmAdmin/contacts?detail=<remoteId>`.
2. `Contacts.vue:60-63` membaca `route.query.detail` → render `ContactDetailPage.vue` (lazy) dengan prop `contactId`.
3. `ContactDetailPage.vue` memicu `fetchRemoteContactById(contactId)` (`:158`). Side effect pada `hospitalStore.fetchHospitalById` hanya jika detail contact tidak mengandung `company`-nya.
4. Playwright: tunggu `.content-card` + section `#contact-faskes-detail` / `#contact-opportunity-detail` setelah async component selesai.

### Blocks

1. **Header profil (avatar, fullName, jobTitle, location, email)**
   - Selector: `.contact-profile-summary` (`GeneralDetails.vue:3-147`).
   - Method & endpoint: `GET contact/fetchcontactbyid?id=<id>`.
   - Params: `id=<remoteId>`.
   - Response mapping:
     - `first_name`, `last_name`, `gender` → nama + warna avatar.
     - `job_title` → sub-title.
     - `last_activity*` & `last_contacted_at` → "Terakhir Interaksi".
     - `email` + `is_own_contact` → link mailto atau placeholder "Email disembunyikan".
     - `city` → chip lokasi.
     - `permissions.can_edit/can_delete` + `is_own_contact` → tombol Edit/Hapus.

2. **Section "Informasi Kontak"**
   - Selector: `.contact-information-card .contact-info-grid` (`GeneralDetails.vue:149-260+`).
   - Method & endpoint: same `fetchcontactbyid`.
   - Response mapping: `firstName/lastName`, `jobTitle`, `gender`, `source|source_name|sourcename`, `email`, `owner`, `telephone_1/telephone_2` → `phoneNumbers[]`, `city`, dll.

3. **Section "Faskes" (`#contact-faskes-detail`)**
   - Selector: `#contact-faskes-detail` (anchor in `GeneralDetails.vue`), kartu Faskes dari `Contact.companies[]`.
   - Method & endpoint: Primary dari `fetchcontactbyid` (`companies[].{id,name,address}`). Fallback bila contact lama tak bawa `companies`: `GET company/fetchcompanybyid?id=<companyId>&nolog=1` untuk ambil `province/city` saat prompt lookup (`useCompanyRegions.fetchCompanyAddress`, `store/contact.ts:1061`).
   - Response mapping: `companies[].id → Contact.companies[].id`, `companies[].name|company_name → name`, `companies[].address → address`.

4. **Section "Peluang" (`#contact-opportunity-detail`)**
   - Selector: `#contact-opportunity-detail`, kartu peluang dari `Contact.projects[]`.
   - Method & endpoint: `fetchcontactbyid` (`projects[]`).
   - Response mapping: `projects[].{id, name|project_name|projects_name, company_name, stage_name, amount_value}` → `Contact.projects[].{id,name,companyName,stageName,amountValue}`.

5. **Tombol "Aktivitas" (membuka ContactHistory)**
   - Selector: `.detail-section-actions .profile-action` label "Aktivitas" (`GeneralDetails.vue:162-164`).
   - Method & endpoint: Membuka `ContactHistory.vue`, yang menggunakan `services/activityLogService.getActivityLogs`: `GET activity-logs?entity=contacts&entity_id=<id>&…` (`services/activityLogService.ts:63-64`).
   - Response mapping: `data.activity_logs[]` → timeline (`ActivityLogRow`).

6. **Tombol "Edit"**
   - Selector: `.profile-action--primary` ("Edit") (`GeneralDetails.vue:117-124`). Visible hanya untuk `isOwnActiveContact && canEditContact`.
   - Method & endpoint: Routing lokal → push `?detail=<id>&edit=1` → page masuk `isEditContact=true` (render `EditContactForm`).

7. **Tombol "Hapus"**
   - Selector: `.contact-delete-button` (`GeneralDetails.vue:126-141`).
   - Method & endpoint: `POST contact/input` dengan `choice:"d"` (lihat Edit modal Block #4).

---

## /crmAdmin/hospitals — Faskes list

### Capture plan
1. Login lalu navigasi ke `/crmAdmin/hospitals`.
2. `RumahSakit.vue:36-40` memanggil `contactStore.setScope('hospital')` + `resetListFilters('hospital')`. `module/rumahSakit/ContactDetails.vue onMounted` memicu `contactStore.initStore()` → `fetchHospitalsForList()` (page 1, per_page 10) dan `loadFilterOptions()` (tanpa cabang/provinsi).
3. Playwright: tunggu `.hospital-table tbody tr` atau `.hospital-table-state`.

### Blocks

1. **Header title "Faskes" + total**
   - Selector: `.hospital-title-group h5`, `.hospital-total` (`module/rumahSakit/ContactDetails.vue:5-9`).
   - Method & endpoint: `GET company` via `hospitalStore.fetchHospitals({ per_page: 10, …filter, search, page })`.
   - Params: `page, per_page, search, kode_cabang, installed_base, visit_urgency, grading, tipe_rs, penyelenggara, provinsi, kota` (CSV multi-value) — lihat `store/contact.ts:775-783` dan `applyFilters` (`ContactDetails.vue:591-606`).
   - Response mapping: `extractList(data, ["companies"]).meta.total` → `hospitalStore.pagination.total` (ditampilkan sebagai "total faskes").

2. **Search box "Cari faskes"**
   - Selector: `#hospital-search-input` (`module/rumahSakit/ContactDetails.vue:23`). Debounce 350ms.
   - Method & endpoint: `GET company`.
   - Params: `search=<query>` + current filters + `per_page=10`.
   - Response mapping: sama Block #1, menggantikan `hospitalStore.items`.

3. **Filter dropdown — tombol trigger**
   - Selector: `.hospital-filter__trigger` (`module/rumahSakit/ContactDetails.vue:46-62`).
   - Method & endpoint saat dibuka: `GET company/filters` (`ContactDetails.vue:546`).
   - Params: `cabang=<csv>` dan/atau `provinsi=<csv>` (cascading; dikirim kalau sudah ada pilihan di draft).
   - Response mapping: `response.data.data || response.data` berupa object dengan key per group → `payload[key][]` tiap item `{value,label,hospital_count|total_faskes}` → `filterOptions[key][]`. Khusus `tipe_rs`/`penyelenggara` di-derive dari `payload.tipe_penyelenggara[]` dengan whitelist tipe `{A,B,C,D,D Pratama}`.

4. **Filter dropdown — "Status Kepemilikan Alat" (single select)**
   - Selector: `fieldset[legend="Status Kepemilikan Alat"] SelectInput` (searchable=false) (`ContactDetails.vue:104-113`).
   - Method & endpoint: `GET company/filters` (opsi) dan apply → `GET company?installed_base=<value>&…` lewat `filterHospitals`.
   - Params: `installed_base=<value>`.
   - Response mapping: option `{value,label,count}` dari `filters.installed_base[]`; count ditempel ke label.

5. **Filter dropdown — "Urgensi Kunjungan"**
   - Selector: `fieldset[legend="Urgensi Kunjungan"] MultiSelectInput` (`ContactDetails.vue:114-122`).
   - Method & endpoint: `GET company/filters`; apply → `GET company?visit_urgency=lt_30,30_90,…`.
   - Response mapping: `filters.visit_urgency[]`.

6. **Filter dropdown — "Grading / Kelayakan Finansial"**
   - Method & endpoint: `GET company/filters`; apply → `GET company?grading=<csv>`.
   - Response mapping: `filters.grading[]`.

7. **Filter dropdown — "Tipe Rumah Sakit"**
   - Method & endpoint: `GET company/filters`; apply → `GET company?tipe_rs=<csv>`.
   - Response mapping: diturunkan dari `filters.tipe_penyelenggara[]` dengan whitelist nilai `{A,B,C,D,D Pratama}`.

8. **Filter dropdown — "Penyelenggara"**
   - Method & endpoint: `GET company/filters`; apply → `GET company?penyelenggara=<csv>`.
   - Response mapping: diturunkan dari `filters.tipe_penyelenggara[]` (yang tidak masuk whitelist tipe RS).

9. **Filter dropdown — "Cabang" (cascading root)**
   - Selector: `fieldset[legend="Cabang"] MultiSelectInput` (`ContactDetails.vue:103-122`, key=`cabang`).
   - Method & endpoint: load → `GET company/filters` (tanpa param). Change → triggers `loadFilterOptions({background:true})` with `cabang=<csv>` (lihat `setFilterValues('cabang', …)` di `ContactDetails.vue:487-497`). Apply → `GET company?kode_cabang=<csv>&…`.
   - Params ke `/filters`: `cabang=<csv>` (memicu BE me-return `provinsi/kota` yang di-scope cabang).
   - Response mapping: `filters.cabang[].{value,label,hospital_count}` → options.

10. **Filter dropdown — "Provinsi" (cascading: cabang → provinsi)**
    - Selector: `fieldset[legend="Provinsi"] MultiSelectInput`.
    - Method & endpoint: load `GET company/filters` (dengan `cabang=<csv>` dari draft). Apply → `GET company?provinsi=<csv>&kode_cabang=<csv>&…`.
    - Params ke `/filters`: `cabang=<csv>` (count provinsi menyesuaikan).
    - Response mapping: `filters.provinsi[].{value,label,hospital_count}`.

11. **Filter dropdown — "Kota / Kabupaten" (cascading: provinsi → kota)**
    - Selector: `fieldset[legend="Kota / Kabupaten"] MultiSelectInput`.
    - Method & endpoint: load `GET company/filters` dengan `cabang=<csv>&provinsi=<csv>`. Apply → `GET company?kota=<csv>&provinsi=<csv>&kode_cabang=<csv>&…`.
    - Response mapping: `filters.kota[].{value,label,hospital_count}`.

12. **Tombol "Terapkan Filter"**
    - Selector: `.hospital-filter__apply` (`ContactDetails.vue:128-134`).
    - Method & endpoint: `GET company` dengan CSV semua kategori yang dipilih (lihat `applyFilters`).
    - Request params: `installed_base, visit_urgency, grading, tipe_rs, penyelenggara, kode_cabang, provinsi, kota, search, page, per_page=10`.
    - Response mapping: `extractList(data, ["companies"])` → `hospitalStore.items[]` via `normalizeHospital` + `meta.*` → pagination.

13. **Tombol "Tambah Faskes Baru"**
    - Selector: `.add-hospital-header-button` (`ContactDetails.vue:138-154`). Visible if `canAddHospital`.
    - Method & endpoint: tidak langsung call API; membuka modal lewat `contactStore.openHospitalModal()` yang me-mount `AddContactModal.vue` (lihat section Faskes Tambah).

14. **Tabel kolom "Nama Faskes"**
    - Selector: `td[data-label="Nama Faskes"].entity-detail-cell` (`ContactDetails.vue:200-230`).
    - Method & endpoint: `GET company` (list).
    - Response mapping (per row via `normalizeHospital`, `store/hospital.ts:124-243`):
      - `Company Name | company_name | name` → `Hospital.name`
      - `email | Email` → sub-label

15. **Tabel kolom "Provinsi"**
    - Selector: `td[data-label="Provinsi"]` (`ContactDetails.vue:231`).
    - Response mapping: `Province | province` → `Hospital.province`.

16. **Tabel kolom "Kota"**
    - Selector: `td[data-label="Kota"]` (`ContactDetails.vue:232`).
    - Response mapping: `City | city`.

17. **Tabel kolom "Tipe Faskes" (financial grade badge)**
    - Selector: `td[data-label="Tipe Faskes"] .financial-grade-badge` (`ContactDetails.vue:233-243`).
    - Response mapping: `Financial Grade | financial_grade | financialGrade` → `Hospital.financialGrade` (digunakan via `normalizeGrade`).

18. **Tabel kolom "Jenis Faskes"**
    - Selector: `td[data-label="Jenis Faskes"]`.
    - Response mapping: `Hospital Type | hospital_type | jenis_rs_name | jenis_rs | …` → `Hospital.hospitalType` (fallback `Industry`).

19. **Tabel kolom "Total Kontak" (link)**
    - Selector: `td[data-label="Total Kontak"] .metric-link`.
    - Response mapping: `Total Contacts | total_contacts | contact_count | contacts_count` → `Hospital.totalContacts`.
    - Klik → `router.push({ path: routes.App.RumahSakit, query: { detail, tab: 'contacts' } })`.

20. **Tabel kolom "Total Peluang"**
    - Selector: `td[data-label="Total Peluang"] .metric-link`.
    - Response mapping: `Total Projects | total_projects | project_count | projects_count | count_active_projects` → `Hospital.totalProjects`.
    - Klik → `?detail=<id>&tab=projects`.

21. **Tabel kolom "Alat Terpasang"**
    - Selector: `td[data-label="Alat Terpasang"] .metric-link`.
    - Response mapping: `Total Installed Equipment | total_installed_equipment | count_installed_bases | installed_equipment_count | installed_products_count | equipment_count` → `Hospital.totalInstalledEquipment`.
    - Klik → `?detail=<id>&tab=installed`.

22. **Tabel kolom "Kunjungan Terakhir"**
    - Selector: `td[data-label="Kunjungan Terakhir"] .last-visit`.
    - Response mapping: `Last Visit At | last_visit_at | last_visit | last_visited_at | latest_visit_at` → `Hospital.lastVisitAt` (urgency bucket dihitung client-side).

23. **Row action "Lihat Detail"**
    - Selector: `td[data-label="Detail"] .detail-button` (`ContactDetails.vue:300-309`).
    - Method & endpoint: Routing lokal → `router.push({ path: routes.App.RumahSakit, query: { detail: <id> } })`.

24. **Pagination**
    - Selector: `.pagination-actions` (`ContactDetails.vue:325-371`).
    - Method & endpoint: `GET company?page=<n>&per_page=10&…` (lihat `changeHospitalPage`).
    - Response mapping: `meta.page/perPage/total/lastPage` → `hospitalStore.pagination`.

---

## Faskes — Tambah modal

### Capture plan
1. Berada di `/crmAdmin/hospitals`, klik `.add-hospital-header-button`.
2. `AddContactModal.vue` (`module/rumahSakit/`) di-mount; memuat regions (`useCompanyRegions.loadRegions`) + hospital lookups (`useHospitalLookups.loadHospitalLookups`).
3. Field Cabang default ke cabang user login (`createCabangField` di `store/contact.ts:502-537`).

### Blocks

1. **Input Nama Faskes / Nomor Telepon / Email Faskes**
   - Selector: `#rs-name`, `#rs-phone-<i>`, `#rs-email` (`module/rumahSakit/AddContactModal.vue:15-98`).
   - Method & endpoint: submit → `POST company/input` (lihat block #9).
   - Response mapping: —

2. **Alamat Google Maps (search + map)**
   - Selector: `#rs-map-address` + `.address-suggestions` (`AddContactModal.vue:107-205`).
   - Method & endpoint: Geocoding eksternal (`services/geocoding.searchAddress`) — bukan BE Laravel.
   - Response mapping: `AddressSearchResult.{province,city,latitude,longitude}` → `rumahSakitForm.{province,city,mapAddress}` + `contactState.hospitalEditLocation`.

3. **Dropdown Provinsi / Kota**
   - Selector: terikat `rumahSakitForm.province` / `.city`.
   - Method & endpoint: `GET master-data/provinsi`, `GET master-data/kotakabupaten` (sama seperti Contact modal Block #4-#5).
   - Response mapping: sama.

4. **Dropdown Jenis Faskes**
   - Selector: terikat `rumahSakitForm.jenis`.
   - Method & endpoint: `GET company/jenisrs` (`composable/useHospitalLookups.ts:60,74`).
   - Params: none.
   - Response mapping: `extractList(data).items[]` → `{ value: id|value|kode|…, label: nama|jenis|… }`.

5. **Dropdown Tipe Faskes**
   - Method & endpoint: `GET company/tipers`.
   - Response mapping: `{value,label}` dari tiap row (`pickOptionValue/Label`).

6. **Dropdown Penyelenggara**
   - Method & endpoint: `GET company/penyelenggarars`.
   - Response mapping: idem.

7. **Dropdown Tipe Marketing G0500**
   - Method & endpoint: `GET company/tipemarketing`.
   - Response mapping: idem.

8. **Dropdown Cabang**
   - Method & endpoint: `GET company/cabang`.
   - Params: none.
   - Response mapping: idem. Default value = `authUser.branch_ids[0] || authUser.branch_id.split(',')[0]` (`store/contact.ts:502-537`).

9. **Tombol "Simpan Faskes"**
   - Selector: tombol submit modal (`AddContactModal.vue` footer).
   - Method & endpoint: `POST company/input` — payload `choice:"i"` + `HospitalPayload` (`store/hospital.ts:439-452` + `store/contact.ts:1785-1812`).
   - Request payload keys: `choice, company_name, company_owner, telephone, email, map_address, address, country, province, city, jenis, industry, tipe, type, penyelenggara, penyelenggaraid, tipe_marketing_go500, kodetipemarketing, kodecabang, description, sirs, status_finance, grading, latitude, longitude`.
   - Response mapping: `findCompanyRecord(data)` → `normalizeHospital` → insert ke `hospitalStore.items`. Jika tidak ada data, fallback `fetchHospitals(lastParams)`.

10. **Tombol "Simpan Edit Faskes"**
    - Trigger: `hospitalEditId !== null` (membuka form dari `RumahSakitDetail.vue` atau list inline).
    - Method & endpoint: `POST company/input` dengan `choice:"u", id:<hospitalId>, …HospitalPayload` (`store/hospital.ts:465-481`), lalu `GET company/fetchcompanybyid?id=<id>` untuk verifikasi.

---

## /crmAdmin/hospitals?detail=<id> — Faskes detail

### Capture plan
1. Di list, klik row atau "Lihat Detail" → URL `/crmAdmin/hospitals?detail=<id>&tab=<projects|contacts|installed|activities>`.
2. `RumahSakitDetail.vue` (`watch(() => props.hospitalId, loadHospital, immediate)` — pattern di `onMounted/watch` setelah import) memicu `hospitalStore.fetchHospitalById(id)` → `GET company/fetchcompanybyid?id=<id>`.
3. Tab default `projects`. `ActivityTimeline` di tab `activities` menerima items via prop (sudah di-detail payload), jadi tidak memanggil `/activity-logs` ulang.

### Blocks

1. **Overview header (nama, badge finance, lokasi, tag kelas/tipe)**
   - Selector: `.hospital-overview .hospital-main` (`RumahSakitDetail.vue:20-75`).
   - Method & endpoint: `GET company/fetchcompanybyid?id=<id>`.
   - Params: `id=<id>`.
   - Response mapping (via `normalizeHospital`): `name, financeStatus (Status Finance|status_finance|Grading|grading|Grade|grade), hospitalClass (Hospital Class|tipe_rs_name|Kelas|…), hospitalType (Hospital Type|jenis_rs_name|…), industry, address, city, province`.

2. **Overview metrics (Visit terakhir, Nilai peluang, Total kontak, Alat terpasang)**
   - Selector: `.overview-metrics .overview-metric` (`RumahSakitDetail.vue:77-125`).
   - Method & endpoint: `fetchcompanybyid` (sama request).
   - Response mapping:
     - `lastVisitAt` → "Visit terakhir"
     - `totalContacts` → "Total kontak" (fallback `hospitalContacts.length`)
     - `totalInstalledEquipment` → "Alat terpasang"
     - "Nilai peluang" = `Σ (projects[].amount_value || projectValue)` dari `projectsassoc[]` (lihat tab Projects).

3. **Purchase Cycle section**
   - Selector: `.purchase-cycle` (`RumahSakitDetail.vue:127-195`).
   - Method & endpoint: Diturunkan dari `hospitalProjects` (status mengandung `won|menang`) atau `installedProducts` (data seed internal, saat ini kosong).
   - Response mapping: `projectsassoc[]` dengan stage "closed_won/won/menang" dipakai sebagai timeline pembelian; tanggal dari `expected_close_date | created_at | date` dan `amount_value | project_value`.

4. **Tab navigation (`projects|contacts|installed|activities|profile`)**
   - Selector: `.detail-tabs button.<tab>-tab` (`RumahSakitDetail.vue:197-243`).
   - Method & endpoint: tab state lokal; data sudah di-fetch via `fetchcompanybyid`.

5. **Tab "projects" — pipeline peluang**
   - Selector: `.projects-panel` (`RumahSakitDetail.vue:245-374`).
   - Method & endpoint: `fetchcompanybyid` → `extractList(data, ["projectsassoc","dealsassoc","projects"])`.
   - Response mapping (via `normalizeProject` di `store/project.ts`): `project.projectName, status/stageName, ownerName, amountValue|projectValue, expectedCloseDate`.

6. **Tab "contacts" — kontak faskes**
   - Selector: `.contact-grid .contact-card` (`RumahSakitDetail.vue:376-471`).
   - Method & endpoint: `fetchcompanybyid` → `extractList(data, ["contacts"])` → `normalizeApiContact` (`store/hospital.ts:385-386`). Juga ada `extractList(data, ["contactassoc"])` → `normalizeContactAssociation` untuk alamat/koordinat (`store/hospital.ts:376-379`).
   - Response mapping: `contacts[].{first_name,last_name,job_title,email,contactNumber,gender,status,last_activity,last_contacted_at}` → kartu kontak.

7. **Tab "installed" — alat terpasang**
   - Selector: `.installed-grid .installed-card` (`RumahSakitDetail.vue:473-513`).
   - Method & endpoint: Saat ini menggunakan `installedProducts = []` (hard-coded). Tidak ada endpoint yang dipanggil FE untuk daftar alat; angka ambil dari `Hospital.totalInstalledEquipment`.

8. **Tab "activities" — ActivityTimeline**
   - Selector: `.activity-card ActivityTimeline` (`RumahSakitDetail.vue:515-525`).
   - Method & endpoint: Items datang dari `hospitalStore.detailActivities` (di-derive dari `fetchcompanybyid` response — kunci list dicari di `activities | activity_logs | activitylogs | activityassoc | activitiesassoc | aktifitas | aktivitas`, `store/hospital.ts:388-396`). Prop `items` membuat `ActivityTimeline` tidak memanggil `/activity-logs` lagi (`ActivityTimeline.vue:82`).
   - Response mapping: per row `normalizeHospitalActivity` → `{id, user_id, user_name, action, entity_name='companies', entity_id, details, frmdvc, created_at}`.

9. **Tab "profile" — Profil Faskes (read view)**
   - Selector: `.profile-panel .hospital-info-grid` (`RumahSakitDetail.vue:533-691`).
   - Method & endpoint: `fetchcompanybyid`.
   - Response mapping: field langsung dari `Hospital` normalisasi: `name, penyelenggara/owner, telephone→phoneNumbers (splitPhoneNumbers), email, province, city, jenis/industry, tipe/hospitalType, tipeMarketingGo500, sirs, financeStatus, address, description, mapAddress`.

10. **Tombol "Edit Faskes"**
    - Selector: `.profile-actions .edit-profile` (`RumahSakitDetail.vue:541-547`). Visible if `canEditHospital`.
    - Method & endpoint: Membuka inline `HospitalForm` (alias `AddContactModal.vue` module rumahSakit). Submit → `POST company/input` dengan `choice:"u"` (lihat Faskes Tambah Block #10).

11. **Tombol "Hapus" Faskes**
    - Selector: `.profile-actions .delete-profile` (`RumahSakitDetail.vue:548-555`). Visible if `canDeleteHospital`.
    - Method & endpoint: `POST company/input` dengan `choice:"d", id:<id>` (`store/hospital.ts:488-495`).

12. **Modal "Riwayat Pembelian"**
    - Selector: `.purchase-history-modal`.
    - Method & endpoint: Tidak ada call khusus; data dari `purchaseTimeline` (derived `hospitalProjects`).

13. **Tombol "Tambah Kontak" (di tab Contacts)**
    - Selector: `.panel-add-button` (`RumahSakitDetail.vue:386-402`). Visible if `canAddContact`.
    - Method & endpoint: Membuka `ContactFormModal` (= `module/contacts/AddContactModal.vue`) pre-filled dengan `company={id:<hospitalId>, name:<hospital.name>}` via `openContactModalForCompany`. Submit → `POST contact/input` (lihat Contact Tambah Block #11).

14. **Tombol "Tambah Peluang" (tab Projects)**
    - Selector: `.panel-add-button` (`RumahSakitDetail.vue:256-273`). Visible if `canAddProject`.
    - Method & endpoint: Routing ke `/crmAdmin/Projects` dengan prefilled company (lihat sub-agent lain). Tidak dibahas detail di sini.

---

## /crmAdmin/companies

- Route didefinisikan di `src/router/index.ts:636-642` sebagai redirect: `/crmAdmin/companies` → `routes.App.RumahSakit` (`/crmAdmin/hospitals`) dengan `query` & `hash` diteruskan. Tidak ada komponen terpisah dan tidak ada API call dari route ini. Semua behavior setelah redirect identik dengan `/crmAdmin/hospitals`.

---

## Catatan tambahan permission masking (Kontak sendiri vs bawahan)

- Backend menandai tiap kontak dengan `is_own_contact` dan `permissions.{can_edit, can_delete, can_view_sensitive_data}`. FE membaca di `normalizeApiContact` (`store/contact.ts:410-456`).
- Field yang di-mask BE saat `is_own_contact=false`:
  - `email` (ditampilkan sebagai badge "Email disembunyikan" di list `.contact-sensitive-badge` dan di detail sebagai `sensitive-hidden-note`).
  - `telephone_1/telephone_2` (daftar `Nomor Telepon` di detail diganti note "Disembunyikan"; aksi call/WhatsApp tidak dirender).
- UI aksi: tombol `Edit`/`Hapus` tidak dirender jika `isOwnContact === false` (hanya tampil "Read-only — milik <owner>"). Walau UI dipaksa muncul, BE `POST contact/input` tetap menolak dengan 403.
- `GET contact/stafflook` membatasi dropdown filter staf pada user login + bawahannya (nilai akan dikirim kembali sebagai `subordinate_ids`).
