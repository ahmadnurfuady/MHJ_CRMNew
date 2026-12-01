# UI → API Mapping — Dashboard & Master/Reference Modules

Sub-Agent 1 of 4. Base URL for every endpoint listed below is the Axios instance exported from `src/services/api.ts` (defaults to `https://mhjcrmapi.siapsoft.com/api`). All "endpoints" are relative to that base; add `/api` prefix when inspecting server logs.

Conventions used in this document:
- `Block#` — sequential identifier per page (used by the Playwright capture script).
- Selectors are either a stable class name taken verbatim from the template, or a Vue child-component tag when no class exists. Line numbers refer to the `.vue` source.
- Request params / Response mapping are taken from the actual axios call, not API_DOCUMENTATION.md.

---

## /crmAdmin — Dashboard Default

Route config in `src/router/index.ts` points `/crmAdmin` (alias `/dashboards/dashboard_default`, `/dashboards/default`) to **`src/pages/dashboard/ManagerDashboard.vue`** — the "Default" dashboard file (`src/pages/dashboard/Default.vue`) is not reachable from the router. Blocks below therefore describe the Manager Dashboard rendered at `/crmAdmin`. The orphan `Default.vue` is documented at the end for completeness.

### Capture plan
1. Login so axios holds a JWT; land on `/crmAdmin`.
2. Wait for the loading indicator `.manager-dashboard__loading` to disappear (initial `Promise.all` resolves).
3. Screenshot the collapsed state first.
4. Click `.manager-dashboard__more-button` ("Lihat Selengkapnya") to reveal `TargetBenchmarkSummary` and `RecentActivity`, then screenshot again.
5. Hover a promo card to catch the Swiper transitions, then click "Lihat Semua" only for the next route capture.

### Blocks

1. **Block#:** #1
   - **Block name:** Hospital Distribution Map (coverage map, top)
   - **DOM selector / Vue ref:** `.manager-dashboard__row--coverage-map` → `<HospitalDistributionMap>` (which renders `<HospitalCoverageMap>` internally)
   - **Method & endpoint:** `GET /dashboard/hospital-map` (via `fetchHospitalMap(mode, userIds)` in `src/services/analyticsService.ts` lines 136–146; called by `HospitalCoverageMap.vue` line 956).
   - **Request params / payload:** query string `{ mode: 'visit' | 'sales', user_id?: number, user_ids?: csv }`. Mode defaults to `'visit'` from `useManagerDashboard.loadHospitalCoverage`; `HospitalCoverageMap` supplies `user_ids` when the filter has >1 user.
   - **Response data mapping:** `data[]` → `HospitalMapPoint`; per point: `name → marker tooltip title`, `city/province → tooltip subtitle`, `lat`/`latitude`, `lng`/`longitude` → marker position, `active_projects_count` → marker badge, `division_sales`/`division_visits` → per-division metric breakdown.

2. **Block#:** #2
   - **Block name:** Promo carousel
   - **DOM selector / Vue ref:** `section.manager-dashboard__promo-card` → `<PromoCarousel>` (`.promo-swiper` → `.promo-slide`)
   - **Method & endpoint:** `GET /dashboard` (via `fetchDashboardBundle()` in `src/services/dashboardService.ts` lines 141–191).
   - **Request params / payload:** `{ branch_id?, division_id?, mode: 'visit', search?, status?, stage?, limit: 100, per_page?, page: 1 }`.
   - **Response data mapping:** `data.promo.data[]` → `promos[]`; per item: `title → .promo-slide__caption strong`, `content → .promo-slide__caption p`, `image_url || image_path → <img :src>`, `id → router-link params.id` (to `PromoCatalogDetail`).

3. **Block#:** #3
   - **Block name:** Quick Actions pill row
   - **DOM selector / Vue ref:** `.manager-dashboard__header` → `<QuickActions>`
   - **Method & endpoint:** (no network) — rendered from the static `managerDashboardData.quickActions` array in `src/core/data/dashboard/manager.ts` lines 26–47.
   - **Request params / payload:** —
   - **Response data mapping:** —

4. **Block#:** #4
   - **Block name:** Key Metrics Grid (KPI cards: Target vs Omset / Win Rate / Funnel Aktif) + Peluang Outcome donut
   - **DOM selector / Vue ref:** `.manager-dashboard__performance` → `<KeyMetricsGrid>` (internally renders KPI cards + `<OpportunityOutcomeChart>`)
   - **Method & endpoint:** `GET /dashboard` (via `fetchDashboardMetrics()` → `fetchDashboardBundle()`), see Block #2.
   - **Request params / payload:** same `{ mode:'visit', limit:100, page:1, ... }` from `useManagerDashboard`.
   - **Response data mapping:** `data.metrics.data` → `DashboardMetricsRaw`; built by `buildKpis()` in `src/core/data/dashboard/manager.ts`:
     - `realisasi_omset` → KPI #1 value (formatted Rp), `target_nominal` → KPI #1 sublabel, `target_achievement_percent` → KPI #1 progress bar.
     - `global_win_rate_percent` → KPI #2 value, `qty_po_terbit` → KPI #2 sublabel, `global_win_rate_percent` → progress.
     - `active_projects_count` → KPI #3 value, `stalled_projects_count` → KPI #3 sublabel "stalled", `funnel_progress_percent` → progress.
     - `win_count` / `lost_count` / `finished_count` / `win_percent` / `lost_percent` → Opportunity Outcome donut (built by `buildOpportunityOutcome`).

5. **Block#:** #5
   - **Block name:** Area Market Coverage (two donut gauges)
   - **DOM selector / Vue ref:** `.manager-dashboard__row--coverage` → `<AreaMarketCoverage>`
   - **Method & endpoint:** `GET /dashboard` (same bundle as Block #2/#4).
   - **Request params / payload:** —
   - **Response data mapping:** From `data.metrics.data`, `buildCoverage` maps:
     - "Cakupan Wilayah" tile: `area_visited_count → value`, `area_progress_percent → progress ring`, `area_target_count → hint`.
     - "Cakupan Pasar" tile: `market_buying_count → value`, `market_progress_percent → progress ring`, `market_base_count → hint`.

6. **Block#:** #6
   - **Block name:** Target & Benchmark Summary (hidden until "Lihat Selengkapnya")
   - **DOM selector / Vue ref:** `.manager-dashboard__row--overview` → `<TargetBenchmarkSummary>`
   - **Method & endpoint:** `GET /dashboard` (same bundle).
   - **Request params / payload:** —
   - **Response data mapping:** `buildBenchmark` on `metrics.data`:
     - `target_tahunan_value` → stat "Target Tahunan", `target_peluang_value` → "Target Peluang" (hint "Target x3"), `real_peluang_value` → "Real Peluang", `revenue_value` → "Revenue".
     - `peluang_progress_percent` → progress bar "Peluang Progres"; `target_progress_percent` → "Target Progres".
     - `winning_chance_percent` → donut "Winning Chance"; `capaian_average_percent` → donut "Rata-rata Capaian".

7. **Block#:** #7
   - **Block name:** Recent Activity list (hidden until "Lihat Selengkapnya")
   - **DOM selector / Vue ref:** `.manager-dashboard__row--activity` → `<RecentActivity>`
   - **Method & endpoint:** `GET /dashboard` — consumed via `fetchRecentActivities(5)` in `src/services/managerDashboardService.ts` (reads `data.activities.data`).
   - **Request params / payload:** same bundle params.
   - **Response data mapping:** `data.activities.data[]` sliced to first 5; per row `title → list item title`, `subtitle → subtitle`, `created_at → "x menit lalu"` (via `timeAgo`), `icon` / `action` → icon + badge colour. BE sets entity-specific labels (tasks/contacts/companies/m_projects/master_information_cards).

Orphan reference — `src/pages/dashboard/Default.vue` renders template-ecommerce modules (`RevenueGrowth`, `SaleCard`, `Deliveries`, `TopProducts`, `NewUser`, `TeamActivities`, `UserVisits`, `LatestTransactions`, `BestSellingProducts`). None of them issue backend calls in this repo; all data is from static fixtures under `src/core/data/`. The router does not expose this page, so no capture is required.

---

## /crmManager — Manager Dashboard

Same component (`src/pages/dashboard/ManagerDashboard.vue`) and same API calls as `/crmAdmin`. The route only differs in page title ("Dashboard Manager") and breadcrumb. Capture plan + blocks are identical to the Dashboard Default section above (Blocks #1–#7).

---

## /crmAdmin/master/jabatan — Master Jabatan

Page: `src/pages/master/MasterJabatan.vue` → wraps `src/module/master/MasterJabatan.vue`.

### Capture plan
1. Visit `/crmAdmin/master/jabatan` while authenticated.
2. Wait for `LoadingSpinner` to disappear (jabatan list loaded).
3. Screenshot default collapsed tree.
4. Click "Buka Semua" (`.btn.btn-sm.btn-light` with text "Buka Semua") to expand all nodes, screenshot.
5. Click "Tambah Jabatan" (`.add-jabatan-button`) to open create modal, screenshot.
6. Close modal; click a row's edit icon (`.user-action-button--edit`) to open edit modal; screenshot.

### Blocks

1. **Block#:** #1
   - **Block name:** Jabatan tree table (list + tree collapse toggles)
   - **DOM selector / Vue ref:** `.table.table-hover.mhj-data-table` inside the card; rows are `tr v-for="(row, index) in visibleRows"` (template lines 48–115).
   - **Method & endpoint:** `GET /master-data/jabatan` (via `masterDataService.getJabatan()` in `src/services/masterDataService.ts` lines 47–50; called by `fetchList()` in `MasterJabatan.vue` line 328).
   - **Request params / payload:** none.
   - **Response data mapping:** Array of `MasterJabatanItem`. Per item: `nama_jabatan → column "Nama Jabatan"`, `keterangan → "Keterangan"` (fallback `-`), `created_at.slice(0,10) → "Tanggal Dibuat"`, `parent_id`/`id` → tree depth + childrenMap. Row counter computed on the client.

2. **Block#:** #2
   - **Block name:** Modal "Tambah/Edit Jabatan" — Submit button
   - **DOM selector / Vue ref:** `.modal.fade.show` (conditional `v-if="showModal"`) → form "Simpan" button `button.btn.btn-primary[type="submit"]`.
   - **Method & endpoint:** `POST /master-data/jabatan` (via `masterDataService.crudJabatan()` lines 53–64). Same endpoint used for create/update/delete, differentiated by `action` field.
   - **Request params / payload:** JSON body `{ action: 'i'|'u'|'d', choice: same as action, id: number|null, nama_jabatan: string, keterangan: string|null, parent_id: number|null }`.
   - **Response data mapping:** `{ msg?: string }` from `sp_jabatan_crud`. On success the component calls `fetchList()` again (Block #1) to refresh.

3. **Block#:** #3
   - **Block name:** Row action "Hapus" (delete icon per row)
   - **DOM selector / Vue ref:** `.user-action-button--delete` inside `<td class="text-end text-nowrap">`
   - **Method & endpoint:** `POST /master-data/jabatan` with `{ action: 'd', id }` (same `crudJabatan`).
   - **Request params / payload:** `{ action: 'd', choice: 'd', id, nama_jabatan: undefined, keterangan: null, parent_id: null }`.
   - **Response data mapping:** `msg` surfaced via SweetAlert; list is reloaded.

---

## /crmAdmin/master/cabang — Master Cabang

Page: `src/pages/master/MasterCabang.vue` → `src/module/master/MasterCabang.vue` (read-only, no mutations).

### Capture plan
1. Visit `/crmAdmin/master/cabang`.
2. Wait for `LoadingSpinner` to disappear.
3. Screenshot full list.
4. Type "jakarta" into `input[type="search"]` to exercise client-side filter; screenshot.

### Blocks

1. **Block#:** #1
   - **Block name:** Cabang table
   - **DOM selector / Vue ref:** `.table.table-hover.mhj-data-table` → `<tr v-for="(item, index) in filtered">` (template line 40).
   - **Method & endpoint:** `GET /master-data/cabang` (`masterDataService.getCabang()` lines 21–24).
   - **Request params / payload:** none.
   - **Response data mapping:** Array of `MasterCabangItem`. `item.KodeCabang → column "Kode Cabang"`, `item.NamaCabang → "Nama Cabang"`. Filter input filters client-side.

---

## /crmAdmin/master/devisi — Master Devisi

Page: `src/pages/master/MasterDevisi.vue` → `src/module/master/MasterDevisi.vue` (read-only).

### Capture plan
1. Visit `/crmAdmin/master/devisi`; wait for data; screenshot.
2. Type keyword into search input; screenshot filtered view.

### Blocks

1. **Block#:** #1
   - **Block name:** Devisi table
   - **DOM selector / Vue ref:** `.table.table-hover.mhj-data-table` → `<tr v-for="(item, index) in filtered">` (line 41).
   - **Method & endpoint:** `GET /master-data/devisi` (`masterDataService.getDevisi()` lines 27–30).
   - **Request params / payload:** none.
   - **Response data mapping:** `MasterDevisiItem[]`. `KodeDevisi → "Kode Devisi"`, `NamaDevisi → "Nama Devisi"`, `NamaAlias → "Nama Alias"` (fallback `-`).

---

## /crmAdmin/master/tipe-marketing — Master Tipe Marketing

Page: `src/pages/master/MasterTipeMarketing.vue` → `src/module/master/MasterTipeMarketing.vue` (read-only).

### Capture plan
1. Visit `/crmAdmin/master/tipe-marketing` (also reachable via aliases `/crmAdmin/master/tipemarketing`, `/crmAdmin/master/tipe_marketing`).
2. Wait for `LoadingSpinner` to disappear; screenshot the table including Status badges.

### Blocks

1. **Block#:** #1
   - **Block name:** Tipe Marketing table
   - **DOM selector / Vue ref:** `.table.table-hover.mhj-data-table` (line 9) → `<tr v-for="(item, index) in items">`.
   - **Method & endpoint:** `GET /master-data/tipe` (`masterDataService.getTipeMarketing()` lines 41–44).
   - **Request params / payload:** none.
   - **Response data mapping:** `MasterTipeMarketingItem[]`. `KodeTipeMarketing → "Kode Tipe"`, `namaTipeMarketing → "Nama Tipe Marketing"`, `Keterangan → "Keterangan"` (fallback `-`), `nonaktif === '0'` → green "Aktif" badge, otherwise red "Nonaktif".

---

## /crmAdmin/users/list — User List

Page: `src/pages/user/UserList.vue` → delegates to `src/module/user/UserListTable.vue` (list) or `src/module/user/AkunSaya.vue` (when `?detail=ID` in query).

### Capture plan
1. Visit `/crmAdmin/users/list` with no query.
2. Wait for `LoadingSpinner` to disappear (users + master options loaded).
3. Screenshot full table.
4. Type text in "Cari nama pengguna" input (debounced 400 ms) to exercise `reload(1)` with `term`; screenshot.
5. Click a cabang filter option in `<SelectInput>` placeholder "Semua cabang (halaman ini)"; screenshot client-side filter.
6. Click a row's name cell to trigger `router.push({ query:{ detail:<id> }})` — the same path re-renders the `AkunSaya` child; screenshot detail.
7. Back out, click the shield-user icon (`.user-action-button--permission`) to navigate to `/crmAdmin/roles?userId=<id>` (next section).
8. Click the trash icon (`.user-action-button--delete`) to open the delete confirm (SweetAlert); DO NOT confirm — screenshot the confirmation only.

### Blocks

1. **Block#:** #1
   - **Block name:** Users table (paginated)
   - **DOM selector / Vue ref:** `.mhj-data-table` inside `.crm-table-scroll` → `<tr v-for="(user, index) in visibleUsers">`.
   - **Method & endpoint:** `GET /user_list/browse` (`userService.browseUsers()` lines 68–71; called in `reload()` line 341).
   - **Request params / payload:** `{ page, per_page, term, role, desc }`.
   - **Response data mapping:** `UserBrowseResponse` → `users = result.data[]`; pagination fields `current_page`, `last_page`, `per_page`, `total`, `from`, `to`. Per row: `firstname+lastname` (or `name`/`email`) → "Nama Lengkap", `email` → "Email", `no_handphone` / `Telephone` → "No. Handphone", `idjabatan → labelFor(jabatan)` → "Jabatan", `KodeCabang` (array) → "Cabang", `KodeDevisi` → "Devisi", `KodeTipeMarketing` → "Tipe Marketing".

2. **Block#:** #2
   - **Block name:** Master options loader (fires once on mount)
   - **DOM selector / Vue ref:** Internal — informs the "Cabang" `<SelectInput>` placeholder "Semua cabang (halaman ini)" and label columns in #1.
   - **Method & endpoint:** Parallel `GET /master-data/cabang`, `GET /master-data/devisi`, `GET /master-data/tipe`, `GET /master-data/jabatan` (via `userService.loadMasterOptions()` lines 117–134).
   - **Request params / payload:** none.
   - **Response data mapping:** Each endpoint returns array of master items normalized into `{ value, label }[]` for the four `UserMasterOptions` groups — used for both the filter select and the per-row label columns.

3. **Block#:** #3
   - **Block name:** Row action "Hapus"
   - **DOM selector / Vue ref:** `.user-action-button--delete`
   - **Method & endpoint:** `POST /userscrm/input` (`userService.crudUser` lines 88–91).
   - **Request params / payload:** `{ choice: 'd', action: 'd', id }`.
   - **Response data mapping:** `{ msg?: string }`; list reloaded after success.

4. **Block#:** #4 (detail mode, query `?detail=<id>`)
   - **Block name:** AkunSaya read-only panel (user card, info sections)
   - **DOM selector / Vue ref:** `<AkunSaya :user-id="detailId">` → `.akun-hero`, `.akun-section`
   - **Method & endpoint:** `GET /userscrm/fetchusersbyid` (via `userService.fetchUserById(id)` lines 74–79; called from `AkunSaya.loadUser()` line 339). Mount also re-runs `userService.loadMasterOptions()` for labels.
   - **Request params / payload:** query `{ id }`.
   - **Response data mapping:** `user` → info panel. Keys surfaced: `firstname`, `lastname` → nama lengkap; `email` → email; `no_handphone` → telepon; `idjabatan` → jabatan label (resolved against master); `KodeCabang` / `KodeDevisi` / `KodeTipeMarketing` → chip labels.

---

## /crmAdmin/roles — Roles & Permissions

Page: `src/pages/user/RolesPermission.vue` → `src/module/user/RolesMatrix.vue`.

### Capture plan
1. Visit `/crmAdmin/roles` (optionally with `?userId=<id>` to auto-select).
2. On mount the component loads: users list, cakupan options, and (if query present) matrix rows.
3. Screenshot empty state when no user is selected.
4. Pick a user from the `<SelectInput>` (placeholder "-- pilih pengguna --"); wait for matrix.
5. Screenshot matrix.
6. Click "Preset Jabatan: BDM" (`.quick-role-preset-btn` text "BDM") to populate checkboxes; screenshot.
7. Click "Simpan Hak Akses" (`button.btn.btn-primary` text "Simpan Hak Akses"); screenshot the SweetAlert success (don't actually save on prod).

### Blocks

1. **Block#:** #1
   - **Block name:** User dropdown
   - **DOM selector / Vue ref:** First `<SelectInput v-model="selectedUserId">` (in `.col-md-6`).
   - **Method & endpoint:** `GET /userscrm` (`userService.getAllUsers()` lines 82–85).
   - **Request params / payload:** none.
   - **Response data mapping:** `{ users: UserCrmItem[] }` → `users.value`; each → `{ value: id, label: fullName + " (email)" }`.

2. **Block#:** #2
   - **Block name:** Cakupan dropdown options (per-row scope selectors inside the matrix)
   - **DOM selector / Vue ref:** `<SelectInput class="permission-scope-select">` (rendered per permission checkbox).
   - **Method & endpoint:** `GET /berkas/cakupanakses` (`menuRoleService.getCakupanAkses()` lines 43–48).
   - **Request params / payload:** none.
   - **Response data mapping:** `data[]` of `{ id, nama }` → `cakupanSelectOptions` `{ value: String(id), label: nama }`.

3. **Block#:** #3
   - **Block name:** Permission matrix table rows
   - **DOM selector / Vue ref:** `.table.table-hover.align-middle` inside `.crm-table-scroll` → `<tr v-for="(row, index) in rows">` (line 88).
   - **Method & endpoint:** `POST /berkas/getflmenu` (`menuRoleService.getFlMenu(username)` lines 24–31). `username` is the `name` field of the selected user.
   - **Request params / payload:** JSON `{ username }`.
   - **Response data mapping:** `data[]` → `rows` (`FlMenuRawItem` + 0/1 permission columns). Per row:
     - `caption` → column "Nama Menu" (plus pathfile sub-label).
     - Parent resolved via `titleById` → column "Parent".
     - `akses`, `tambah`, `koreksi`, `hapus`, `export` → checkbox cells (bound to `0|1`).
     - `cakupan_tampil` / `cakupan_tambah` / `cakupan_koreksi` / `cakupan_hapus` → scope dropdowns (bound to id from `m_cakupan_akses`).

4. **Block#:** #4
   - **Block name:** "Simpan Hak Akses" submit button
   - **DOM selector / Vue ref:** `.col-md-6.d-flex.align-items-end button.btn.btn-primary`
   - **Method & endpoint:** `POST /berkas/saveedit` (`menuRoleService.savePermissions(rows)` lines 34–37).
   - **Request params / payload:** The full `rows` array (each row with permission + scope fields).
   - **Response data mapping:** `{ message?: string }` surfaced as `feedback` alert.

---

## /crmAdmin/settings — Settings root

Router config (`src/router/index.ts` line 158) redirects `/crmAdmin/settings` → `routes.CrmAdmin.Promo = '/crmAdmin/settings/promo'`. No page is rendered for this path. For capture scripts, treat it as a navigation smoke test: visiting `/crmAdmin/settings` should land on the Promo settings page below.

---

## /crmAdmin/settings/promo and /crmAdmin/promos — Promo

Two distinct pages share the "Promo" name:

- **Admin settings page** at `/crmAdmin/settings/promo` → `src/pages/settings/Promo.vue` (CRUD promo).
- **Catalog page** at `/crmAdmin/promos` → `src/pages/promo/PromoList.vue` (read-only catalog for sales users). Detail at `/crmAdmin/promos/:id` → `src/pages/promo/PromoDetail.vue`.

### Capture plan — Settings Promo (`/crmAdmin/settings/promo`)
1. Visit the route; wait for `.promo-empty` ("Memuat promo...") to disappear (two parallel requests: list + lookups).
2. Screenshot metrics + card grid.
3. Type in the search input and click status pills (`.promo-filter`) to test client-side filtering; screenshot.
4. Click `.promo-add-button` to open the modal; screenshot empty form.
5. Change `target_type` to each value via `<SelectInput id="promo-target-type">` to reveal dependent fields (Divisi/Cabang/Jabatan); screenshot each.
6. Click `.promo-icon-button` (edit) on an existing card; screenshot pre-filled form.
7. Click the status button inside a card (text "Aktifkan"/"Nonaktifkan") to exercise the inline PATCH-equivalent `postForm(..., _method=PUT)`.

### Blocks — Settings Promo

1. **Block#:** #1
   - **Block name:** Promo list (metric tiles + card grid)
   - **DOM selector / Vue ref:** `.promo-overview__metrics` + `.row.g-4 > .col-xxl-4` cards inside `.promo-list-card`.
   - **Method & endpoint:** `GET /master-information-cards` (`promoService.getPromos()` → `fetchPromos()` line 749).
   - **Request params / payload:** none.
   - **Response data mapping:** Array of `PromoApiItem`. Per item mapped by `normalizePromo`:
     - `title` → `.promo-card__body h5`.
     - `content` → `.promo-offer span`.
     - `image_url || image_path || image` → `.promo-card__media img[src]`.
     - `is_active` → `.promo-status` badge class and label; also `activeCount` metric.
     - `start_date` / `end_date` → `.promo-period strong` (via `formatDateRange`).
     - `target_type`, `target_branch_id`, `target_jabatan_id`, `target_division_code`, `target_division_name` → `.promo-product` text (via `targetLabel`).
     - `sort_order`, `id` → sort order inside `filteredPromos`.
     - Metric tiles: `promos.length`, computed `activeCount`.

2. **Block#:** #2
   - **Block name:** Target lookups (branch/jabatan/divisi options inside the form)
   - **DOM selector / Vue ref:** `<SelectInput id="promo-target-type">`, `<select id="promo-branch">`, `<select id="promo-jabatan">`, `<SelectInput id="promo-division">`.
   - **Method & endpoint:** Parallel (in `loadTargetLookups()` line 886): `GET /master-data/cabang` + `GET /master-data/jabatan` + `GET /master-data/devisi`.
   - **Request params / payload:** none.
   - **Response data mapping:** `cabang[] → branchOptions` ({ value: numeric id/KodeCabang, label: NamaCabang }), `jabatan[] → jabatanOptions` ({ value: id, label: nama_jabatan }), `devisi[] → divisionOptions` ({ value: KodeDevisi, label: NamaDevisi }). Used in form selects and `targetLabel` on cards.

3. **Block#:** #3
   - **Block name:** Modal "Tambah Promo / Edit Promo" — Save
   - **DOM selector / Vue ref:** `<Modal>` with form `.mhj-form` → submit button `button.btn.btn-primary[type="submit"]` (text "Simpan Promo" / "Simpan Perubahan").
   - **Method & endpoint:**
     - Create: `POST /master-information-cards` (multipart) via `promoService.createPromo` (postForm, lines 122–128).
     - Update: `POST /master-information-cards/{id}` with FormData field `_method=PUT` (`promoService.updatePromo`, lines 131–137).
   - **Request params / payload:** multipart FormData built by `buildFormData`:
     - `title`, `content`, `is_active` ('1'/'0'), `start_date`, `end_date`, `target_type`, `target_branch_id`, `target_jabatan_id`, `target_division_code`, `sort_order`.
     - `image` (File) when a new file was chosen, else `remove_image=1` when the user cleared the existing image.
     - Update additionally sends `_method=PUT`.
   - **Response data mapping:** `{ data?: PromoApiItem } | PromoApiItem` → used to refresh list via subsequent `fetchPromos()`.

4. **Block#:** #4
   - **Block name:** Inline toggle "Aktifkan / Nonaktifkan"
   - **DOM selector / Vue ref:** `.promo-card button.btn-light.btn-sm` (first button in `.promo-actions`).
   - **Method & endpoint:** `POST /master-information-cards/{id}` with `_method=PUT` (`promoService.updatePromo`).
   - **Request params / payload:** Same shape as create, just with `is_active` flipped; no image attached.
   - **Response data mapping:** Returned promo is ignored for UI (optimistic update), but errors roll back `is_active`.

5. **Block#:** #5
   - **Block name:** Row action "Hapus promo"
   - **DOM selector / Vue ref:** `.promo-icon-button.is-danger` inside each `.promo-card`.
   - **Method & endpoint:** `DELETE /master-information-cards/{id}` (`promoService.deletePromo`).
   - **Request params / payload:** path `{id}` only.
   - **Response data mapping:** on success the card is removed from `promos`.

### Capture plan — Promo Catalog (`/crmAdmin/promos`)
1. Visit route; wait for `.promo-grid` to render.
2. Click each tab (`.promo-filters button` with label `Semua` / `Berlangsung` / `Akan datang` / `Berakhir`) — each triggers `loadFiltered(status)`.
3. Open division filter (`.promo-filter-trigger`), pick 1–2 options via `<MultiSelectInput>`.
4. Click a card to navigate to `/crmAdmin/promos/:id`.

### Blocks — Promo Catalog list

1. **Block#:** #1
   - **Block name:** Promo catalog grid + status tabs (with counts)
   - **DOM selector / Vue ref:** `.promo-catalog__content-card` → `.promo-grid` (populated from `usePromoCatalogFilter`), plus `.promo-filters` tabs showing `counts[filter]`.
   - **Method & endpoint:** `GET /master-information-cards?published=1&status={status}` (`promoService.getPromoCatalog(status)` lines 113–119). Status tab click re-fires the request.
   - **Request params / payload:** `{ published: 1, status: 'all'|'active'|'upcoming'|'ended' }`.
   - **Response data mapping:** `items = data[]` normalized by `normalizePromo`; `meta.counts → counts` for tab badges. Per card: `title → h-tag`, `content → paragraph`, `image_url / image_path → cover`, period/target same as settings page.

2. **Block#:** #2
   - **Block name:** Division filter options
   - **DOM selector / Vue ref:** `<MultiSelectInput v-model="divisionFilter">` inside `.promo-filter-panel`.
   - **Method & endpoint:** `GET /master-data/devisi` (`masterDataService.getDevisi()`).
   - **Request params / payload:** none.
   - **Response data mapping:** `KodeDevisi`/`NamaDevisi` → options; filter is applied client-side against `targetDivisionCode`.

### Blocks — Promo Catalog detail (`/crmAdmin/promos/:id`)

1. **Block#:** #1
   - **Block name:** Promo detail content
   - **DOM selector / Vue ref:** `.promo-detail__content` (`<article>`).
   - **Method & endpoint:** `GET /master-information-cards` via the shared `usePromoCatalog().loadPromos()`; the detail component finds the current promo by route id from the normalised `items` array (no dedicated detail endpoint is called).
   - **Request params / payload:** none (unauthenticated catalog list).
   - **Response data mapping:** single `PromoCatalogItem`: `title`, `content`, `imageUrl`, `startDate`/`endDate` (via `formatPromoPeriod`), `targetType` + target fields (via `promoTargetLabel`).

---

## /crmAdmin/settings/target — Target

Page: `src/pages/settings/Target.vue`.

### Capture plan
1. Visit `/crmAdmin/settings/target`.
2. Wait for list request to settle (spinner inside `.target-empty` disappears).
3. Screenshot metrics row + grid.
4. Change year/month filter via the two `select.target-filter-select` in the header — each triggers `fetchList()`.
5. Change cabang / divisi filter inside the toolbar — ditto.
6. Click `.target-add-button` to open create modal; screenshot.
7. Click a row's `.target-action--edit` to open edit; screenshot pre-filled form.

### Blocks

1. **Block#:** #1
   - **Block name:** Metric cards (Total Target / Total Realisasi / % Capaian / Gap) + grid table
   - **DOM selector / Vue ref:** `.target-overview__metrics` (tiles) + `.target-grid` table.
   - **Method & endpoint:** `GET /target` (`targetService.list(filter)` lines 38–47).
   - **Request params / payload:** query built by `cleanParams`: `{ tahun, bulan, kode_cabang, kode_devisi, search, limit }`. Blank values are stripped.
   - **Response data mapping:** `data → targets`, `kpi → kpi.value`. Per metric: `kpi.total_target → tile 1`, `kpi.total_baris → tile 1 subtitle`, `kpi.total_realisasi → tile 2`, `kpi.avg_capaian → tile 3 (+ badge via `achievementBadgeClass`), `kpi.gap → tile 4`.
     Per row: `nama_bulan`, `tahun`, `nama_cabang`, `nama_devisi`, `nominal`, `realisasi`, `persentase_capaian` (badge), `selisih` (negative class), `keterangan`.

2. **Block#:** #2
   - **Block name:** Cabang / Divisi filter + modal selects
   - **DOM selector / Vue ref:** `select#target-cabang`, `select#target-devisi` inside the modal, and the toolbar filters.
   - **Method & endpoint:** `GET /target/master/cabang` and `GET /target/master/devisi` (`targetService.getCabang` / `getDevisi`).
   - **Request params / payload:** none.
   - **Response data mapping:** `data[]` of `{ kode, nama }` → `cabangOptions` / `devisiOptions`; also drives toolbar `select` option labels.

3. **Block#:** #3
   - **Block name:** Modal "Tambah/Edit Target" — Submit
   - **DOM selector / Vue ref:** `.target-form` form → submit button.
   - **Method & endpoint:**
     - Create: `POST /target` (`targetService.create(payload)`).
     - Update: `PUT /target/{id}` (`targetService.update(id, payload)`).
     - Detail prefill (when editing): `GET /target/{id}` (`targetService.detail(id)`).
   - **Request params / payload:** `TargetFormPayload` — `{ tahun, bulan, kode_cabang, kode_devisi, nominal, realisasi, keterangan }`.
   - **Response data mapping:** Response `{ data: TargetItem }` for detail is spread into the form; create/update return no content and trigger `fetchList()`.

4. **Block#:** #4
   - **Block name:** Row action "Hapus"
   - **DOM selector / Vue ref:** `.target-action--delete` per row.
   - **Method & endpoint:** `DELETE /target/{id}` (`targetService.remove`).
   - **Request params / payload:** path only.
   - **Response data mapping:** on success the list is re-fetched.

---

## /crmAdmin/logs — Activity logs

Page: `src/pages/logs/ActivityLogs.vue`. Two tabs: "Log Aktivitas" and "Notifikasi".

### Capture plan
1. Visit `/crmAdmin/logs`; wait for `.logs-state` spinner "Memuat log aktivitas..." to disappear.
2. Screenshot the activity list.
3. Click filter pills `.logs-filters button` ("Semua", "Kontak", "Peluang", "Tugas", "Dokumen" — labels come from backend).
4. Type in `.logs-search input` to narrow (client-side).
5. Click the "Notifikasi" tab (`button[role="tab"]` with text "Notifikasi"); wait for notifications to load.
6. Hover any unread notification to reveal "Tandai semua dibaca" hover state; click to exercise `markAllRead`.

### Blocks

1. **Block#:** #1
   - **Block name:** Activity log list
   - **DOM selector / Vue ref:** `.logs-list > .log-item` (populated by `pagedActivities`).
   - **Method & endpoint:** `GET /dashboard/systemactivity` (`fetchSystemActivities()` in `src/services/managerDashboardService.ts` lines 321–370; called by `loadActivities()` line 445).
   - **Request params / payload:** none.
   - **Response data mapping:** `data[]` of `SystemActivityRow`. Per row: `Title` (BE-provided) → `h2`; `subtitle` derived in `mapRow` from `details` → `<p>`; `created_at` → `<time>` + `timeAgo`; `action` → badge class; `entity_name` → entity label; `user_name` → `.log-item__author`; `BadgeColor`, `filter`/`activity_filter` → filter pill bucket.

2. **Block#:** #2
   - **Block name:** Filter pills (Semua + per-category)
   - **DOM selector / Vue ref:** `.logs-filters button` (from `filterOptions`).
   - **Method & endpoint:** `GET /dashboard/activity-filters` (`fetchActivityFilterOptions()` lines 297–305; called in `loadActivities` after main fetch).
   - **Request params / payload:** none.
   - **Response data mapping:** `data[]` of `{ value, label }` → filter pill labels + value used by `countFor()` to show counts.

3. **Block#:** #3
   - **Block name:** Notifications tab list
   - **DOM selector / Vue ref:** `.notifications-list > .notification-item` (populated by `pagedNotifications` from `useNotificationStore`).
   - **Method & endpoint:** `GET /notifications` (`notification` store line 172 — `refreshNotifications`), plus `GET /notifications/unreadcount` (line 196).
   - **Request params / payload:** none.
   - **Response data mapping:** `BackendNotification[]`: `id → li key`, `type → badge/icon`, `message` parsed by regex `^[title]\s*body$` into `.title-row h2` and body paragraph, `is_read` → `.is-unread`, `updated_at → receivedAt`, `url → click target`. Separate unread count drives the toolbar badge.

4. **Block#:** #4
   - **Block name:** "Tandai semua dibaca" button
   - **DOM selector / Vue ref:** `.mark-all-button`
   - **Method & endpoint:** `PATCH /notifications/markallread` (`notification` store line 240).
   - **Request params / payload:** empty body.
   - **Response data mapping:** on success store flips all `read=true` locally.

5. **Block#:** #5
   - **Block name:** Click an unread notification
   - **DOM selector / Vue ref:** `.notification-item.is-unread.is-clickable`
   - **Method & endpoint:** `PATCH /notifications/{id}/read` (store line 226).
   - **Request params / payload:** path `{id}`.
   - **Response data mapping:** marks the one entry as read locally; `url` field optionally used to router.push elsewhere.

---

## /crmAdmin/calendar — Kalender

Page: `src/pages/kalender/Kalender.vue` → renders `<UnifiedCalendarView>`; data sourced from the Pinia task store (`src/store/task.ts`).

### Capture plan
1. Visit `/crmAdmin/calendar`; wait for the calendar skeleton to populate (first `taskStore.fetchTasks()` promise).
2. Screenshot month view.
3. Click each `.kalender-period-button` ("Hari ini", "Minggu ini", "Bulan ini", etc.) to change `periodFilter` (client-side).
4. Click `.kalender-export-button` with "CSV" then "Excel" labels to exercise export routines — these are client-side exports, no server call.
5. Click a task chip inside the calendar to trigger `handleOpenEntry` (navigates to the task page); screenshot the navigation.

### Blocks

1. **Block#:** #1
   - **Block name:** Calendar entries (task chips rendered in grid)
   - **DOM selector / Vue ref:** `<UnifiedCalendarView :entries="filteredEntries">` (rendered as `.kalender-grid`/`.kalender-day` in child).
   - **Method & endpoint:** `GET /tasks` via `taskStore.fetchTasks()` — internally calls `api.getbydata('tasks', requestParams)` (`src/store/task.ts` line 832). Further pages are fetched in parallel through the same endpoint when `last_page > 1`.
   - **Request params / payload:** `requestParams` built by the store — includes paging (`page`, `per_page`), filter fields (status, assignee, project, etc., all defaulting to unset for calendar use).
   - **Response data mapping:** Each row (`DashboardTaskRow`-like) is mapped by `mapTaskToCalendarEntry` into `{ id, title (task_name/task_subject), start (due_date), company_name, projects_name, status }`, which `UnifiedCalendarView` renders as daily chips.

The `UnifiedCalendarView`'s "Buka detail" interaction delegates back to `router.push` — no API call.

---

## /crmAdmin/piutang — Piutang KPI

Page: `src/pages/piutang/PiutangPage.vue` (list) + `src/pages/piutang/PiutangDetailPreview.vue` (child preview when a row is clicked).

### Capture plan
1. Visit `/crmAdmin/piutang`; wait for `.piutang-search__loading` spinner to disappear.
2. Screenshot list + status tabs.
3. Click each status tab (active = "on_progress", "terlambat", "lunas" controlled by `activeTab`) — the list is re-fetched when the search changes but status counts are taken from the single bundled response.
4. Open filter popover (`.piutang-filter__trigger`) → change grading/tipe-rs/kode-cabang etc. → click "Terapkan"; wait for `fetchPiutangList(filterParams)` to resolve; screenshot.
5. Type in `#piutang-search-input` to exercise server-side search (debounced inside the watch).
6. Click a row to switch to `PiutangDetailPreview`; screenshot (no additional HTTP — data comes from the list selection).

### Blocks

1. **Block#:** #1
   - **Block name:** Piutang list with status counts
   - **DOM selector / Vue ref:** `.piutang-panel` card body (rows rendered by nested template); status tabs via `activeTab` controls.
   - **Method & endpoint:** `GET /dashboardpiutang/daftar` (via `fetchPiutangList()` in `src/services/piutangService.ts` line 105, using `api.getbydata`).
   - **Request params / payload:** `{ search? }`. The service also executes a parallel `GET /company` with filter params when any Faskes filter is active (line 107).
   - **Response data mapping:** `response.data.data[]` → `items` (`Piutang[]`): `nama_pelanggan → faskes`, `deskripsi → produk`, `no_nota → noNota`, `nilai_piutang → totalPiutang`, `tgl_jatuh_tempo → jatuhTempo`, `tgl_lunas → tanggalLunas`, `status → status`, `detail_termin → detailTermin`, `label_timeline → labelWaktu`. `total_per_status → status badge counts`.

2. **Block#:** #2
   - **Block name:** Filter dropdown options (grading, tipe_rs, cabang, kota, etc.)
   - **DOM selector / Vue ref:** Inputs inside `.piutang-filter__dropdown` (installed_base / visit_urgency / grading / tipe_rs / penyelenggara / cabang / provinsi / kota).
   - **Method & endpoint:** `GET /dashboardpiutang/filters` (via `api.getbydata('dashboardpiutang/filters', params)` at `PiutangPage.vue` line 363).
   - **Request params / payload:** `params` with current cascading selections (e.g. `kode_cabang`, `provinsi`).
   - **Response data mapping:** Response feeds the dropdown option lists (filter options, counts per value). These drive the subsequent `fetchPiutangList` + `/company` request.

---

## /crmAdmin/Report — Report

Page: `src/pages/reports/SalesReport.vue` (also mapped from `/crmAdmin/report` and `/reports/sales`).

### Capture plan
1. Visit `/crmAdmin/Report`.
2. Screenshot the table — the page uses static demo data; no spinner.
3. Click sort headers inside `<Table>` to exercise client-side sort.

### Blocks

1. **Block#:** #1
   - **Block name:** Sales Report table
   - **DOM selector / Vue ref:** `.sale-report .recent-table` → `<Table :tableConfig="tableConfig">`.
   - **Method & endpoint:** (no network) — rows come from static fixture `salesReport` in `src/core/data/reports.ts`.
   - **Request params / payload:** —
   - **Response data mapping:** —

The route is still listed in the sidebar; treat its capture as a baseline (confirm no unexpected XHRs fire).

---

## /crmAdmin/materi-dokumen — Materi Dokumen

Page: `src/pages/materiDokumen/MateriDokumenList.vue` (also `/crmAdmin/materi-dokumen/preview` for `MateriDokumenPreview.vue`).

### Capture plan
1. Visit `/crmAdmin/materi-dokumen`; wait for the division grid to render.
2. Click a division row (`.document-row`) to drill into product types; screenshot.
3. Click a product type to drill into documents (currently sourced from static data in the component).
4. Use the search input to exercise client-side filtering.

### Blocks

1. **Block#:** #1
   - **Block name:** Division list
   - **DOM selector / Vue ref:** `.document-list button.document-row` (first tier, "Daftar divisi" aria-label).
   - **Method & endpoint:** `GET /master-data/devisi` (`masterDataService.getDevisi()` at line 241).
   - **Request params / payload:** none.
   - **Response data mapping:** `MasterDevisiItem[]` → `divisions.value`; per button `label = NamaDevisi`, `value = KodeDevisi`.

2. **Block#:** #2
   - **Block name:** Product type list
   - **DOM selector / Vue ref:** `.document-list button.document-row` (second tier, "Daftar tipe produk").
   - **Method & endpoint:** `GET /tasks/produk?divisi={KodeDevisi}&limit=10000` (`masterDataService.getProduk(divisi)` lines 33–38).
   - **Request params / payload:** `{ divisi, limit: 10000 }`.
   - **Response data mapping:** `{ produk: { value, label }[] }` → distinct product types rendered as rows.

3. **Block#:** #3
   - **Block name:** Document list per product type
   - **DOM selector / Vue ref:** `.document-list button.document-row` (third tier). The preview sub-route `MateriDokumenPreview.vue` renders a hardcoded template.
   - **Method & endpoint:** (no network) — documents list uses a static map inside the page.
   - **Request params / payload:** —
   - **Response data mapping:** —

---

## /akun-saya — Akun Saya profile

Page: `src/pages/user/AkunSaya.vue` → `src/module/user/AkunSaya.vue` (same component used by User List detail mode).

### Capture plan
1. Visit `/akun-saya`; wait for `detailLoading` to become false.
2. Screenshot hero + chip row.
3. Click the avatar camera (file input `#photo-input` — `choosePhoto`) to open the OS file picker (skip in automation; verify the button state only).
4. Click "Hapus foto" (`.akun-photo-remove`) if a photo is present to clear local storage copy.
5. Click "Logout" or similar if present in the overflow — this calls `authStore.logout()` (out of scope for this module).

### Blocks

1. **Block#:** #1
   - **Block name:** User profile card (name, email, phone, chips for Cabang / Devisi / Tipe Marketing / Jabatan)
   - **DOM selector / Vue ref:** `.akun-hero`, `.akun-section` sections (template in `src/module/user/AkunSaya.vue`).
   - **Method & endpoint:** `GET /userscrm/fetchusersbyid` (via `userService.fetchUserById(id)` — called by `loadUser()` line 339). `id` comes from `authStore.user?.id` (own profile) or from the `userId` prop (User List detail mode).
   - **Request params / payload:** query `{ id }`.
   - **Response data mapping:** `user` → UI fields: `firstname + lastname → .akun-hero name`, `email → email chip/row`, `no_handphone / Telephone → phone chip`, `idjabatan → Jabatan (via `userService.loadMasterOptions`)`, `KodeCabang`/`KodeDevisi`/`KodeTipeMarketing` → chip rows (multi-value via `toCodeArray` + `labelsFor`).

2. **Block#:** #2
   - **Block name:** Master options loader (chip labels)
   - **DOM selector / Vue ref:** Affects every chip in Block #1.
   - **Method & endpoint:** Parallel `GET /master-data/cabang`, `GET /master-data/devisi`, `GET /master-data/tipe`, `GET /master-data/jabatan` (via `userService.loadMasterOptions()`).
   - **Request params / payload:** none.
   - **Response data mapping:** Four `MasterOption[]` arrays kept in `masterOptions`; used by `labelFor` / `labelsFor` to replace raw codes with human labels in the profile view.

3. **Block#:** #3
   - **Block name:** Profile photo controls
   - **DOM selector / Vue ref:** `.akun-photo-upload`, `.akun-photo-remove`.
   - **Method & endpoint:** (no network) — profile photos are stored per user in `localStorage` via `src/services/profilePhotoStorage.ts` (`getProfilePhoto`, `saveProfilePhoto`, `deleteProfilePhoto`). No backend endpoint is called for photo upload/removal in this page.
   - **Request params / payload:** —
   - **Response data mapping:** —
