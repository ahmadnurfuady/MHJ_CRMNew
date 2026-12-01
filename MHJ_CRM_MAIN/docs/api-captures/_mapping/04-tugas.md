# Module Tugas (Task) — UI ↔ API Mapping

Base `axios` instance: `src/api/index.ts` (`BASE_API_URL` = `VITE_API_BASE_URL` / `VITE_APP_API_URL`). All paths below are appended to that base.

Router entry (`src/router/index.ts:670-673`):
```
path: routes.App.Task  // '/crmAdmin/task'  (alias '/app/task')
name: 'Task'           // component: @/pages/task/Task.vue
```

Detail page is **not** a separate route; `Task.vue` branches on `route.query.detail=<id>` and mounts `TaskDetailPage.vue` (see `src/pages/task/Task.vue:5,31-34`). Modals (`Tambah` / `Edit`) are Bootstrap-5 modals rendered by `SalesTaskForm` / `AppSpecialistTaskForm` → `NewTask.vue` (`modal-id="sales-task-modal"` or `"app-specialist-task-modal"`).

Store: `src/store/task.ts` (Pinia `useTask`). Comment service: `src/services/taskCommentService.ts`. FCM: `src/firebase/messaging.ts` + `src/store/notification.ts`.

---

## /crmAdmin/task — Task List (state: landing, no query)

Rendered by `src/module/task/TaskList.vue` (wrapped by `src/pages/task/Task.vue`). On mount: `onMounted` → `store.fetchTaskFilters()` (line 1034). Data load trigger lives in `Task.vue:36-41` → `taskStore.fetchTasks()` (unparameterised first page, auto-paginates remaining pages via `Promise.all`).

### Blocks

1. **Block 1 — Header counter "N tugas ditampilkan"**
   - Selector: `.task-list-header .task-total` (`TaskList.vue:6-8`).
   - Method & endpoint: `GET /api/tasks` (via `api.getbydata('tasks', params)`, `store/task.ts:832`).
   - Request params: none on initial call; the store then auto-fetches pages 2..lastPage with `{ page }` (`store/task.ts:845-850`).
   - Response mapping: count is `filteredTasks.length` after FE filters; raw list extracted by `extractTasks()` reads `payload.tasks | payload.data | payload.list` and each row is run through `normalizeTask()` (`store/task.ts:140-153,364-447`). Pagination meta → `pagination.{page,perPage,total,lastPage}`.

2. **Block 2 — Search input "Cari tugas, faskes, peluang, atau owner..."**
   - Selector: `#task-search-input` (`TaskList.vue:25`), `v-model="searchQuery"`.
   - Method & endpoint: **no network** — purely local filter over `taskRows` in `filteredTasks` (`TaskList.vue:702-749`). Matches against `title, category, hospital, subtitle, contact, projectName, owner, description, serialNumber, products, divisions, type`.

3. **Block 3 — Filter popover trigger ("Filter" button with counter)**
   - Selector: `.task-filter-trigger` (`TaskList.vue:48-66`). Opens `.task-filter-panel` (line 70).
   - Method & endpoint: panel options populated by `GET /api/tasks/filters` (`store/task.ts:917`, called in `onMounted` → `store.fetchTaskFilters()`).
   - Request params: `{ cabang? }` (cascade). Initial call has none.
   - Response mapping: `data.divisi[]`, `data.faskes[]` (incl. `kode_cabang`, `hospital_count`), `data.cabang[]`, `data.owner[]` → `lookups.filters.{divisi,faskes,cabang,owner}` (`store/task.ts:922-951`).

4. **Block 4 — Filter dropdown "Divisi"**
   - Selector: `TaskSearchableSelect#task-filter-divisi` (`TaskList.vue:95-102`).
   - Method & endpoint: served by same `GET /api/tasks/filters` response → `lookups.filters.divisi[]` (`.value=KodeDevisi, .label=NamaDevisi`).
   - Filtering: pure FE match of `selectedDivisiLabel` against row `task.divisions[]` (CSV of names from SP).

5. **Block 5 — Filter dropdown "Cabang"**
   - Selector: `TaskSearchableSelect#task-filter-cabang` (`TaskList.vue:103-110`).
   - Response mapping: `data.cabang[].{value, label}` → `lookups.filters.cabang`.
   - Side effect: changing `cabangFilter` filters `visibleFaskesOptions` (`TaskList.vue:540-544`) and resets `faskesFilter` when mismatched (`watch` 586-594).

6. **Block 6 — Filter dropdown "Faskes" (cascaded by cabang)**
   - Selector: `TaskSearchableSelect#task-filter-faskes` (`TaskList.vue:111-118`).
   - Response mapping: `data.faskes[].{value=company_id, label, kode_cabang, hospital_count}` → `lookups.filters.faskes` (`store/task.ts:943-945`).

7. **Block 7 — Filter dropdown "Owner"**
   - Selector: `TaskSearchableSelect#task-filter-owner` (`TaskList.vue:119-126`).
   - Response mapping: `data.owner[].{value=user_id, label}` → `lookups.filters.owner`.

8. **Block 8 — View switch "Daftar / Kalender"**
   - Selector: `.task-view-switch button` (`TaskList.vue:138-157`); writes `?view=calendar` query.
   - Method & endpoint: no new call — Calendar reuses the same `fetchTasks()` payload (`store/task.ts:844-852`) rendering `TaskCalendarView`.

9. **Block 9 — "Buat Tugas Baru" button (opens Tambah modal)**
   - Selector: `.add-task-header-button[data-bs-target=#sales-task-modal | #app-specialist-task-modal]` (`TaskList.vue:159-169`). Target comes from `useTaskFormTarget()`.
   - Method & endpoint: no call on click; opens the Bootstrap modal rendered by `NewTask.vue`. Pre-fetch on modal mount — see **Task "Tambah" modal**.

10. **Block 10 — Period chips "Semua / Harian / Mingguan / Bulanan / Tahunan"**
    - Selector: `.task-period-button` (`TaskList.vue:177-187`). `v-model="periodFilter"`.
    - Method & endpoint: **no network** — client-side date filter via `activePeriodRange()` and `parseDate(scheduledAt | dueDate | createdAt)` (`TaskList.vue:702-714, 762-789`).

11. **Block 11 — Export buttons "CSV / Excel"**
    - Selector: `.task-export-button` (`TaskList.vue:191-211`).
    - Method & endpoint: **no network** — generates file in-browser from `filteredTasks` via `exportTasks('csv'|'excel')` (`TaskList.vue:856-958`). Downloads `tugas-<period>-YYYY-MM-DD.(csv|xls)` using the `exportColumns` list.

12. **Block 12 — Task table row (per row) — Column "Nama Tugas"**
    - Selector: `td[data-label="Nama Tugas"] .task-identity-button` (`TaskList.vue:257-287`). Click → `openTaskDetail(item)` → `router.push({ query: { ...route.query, detail: String(item.id) } })` (960-971).
    - Response mapping (`fetchTasks`): `item.title` ← `normalizeTask` pick of `task_name|title|judul`; `item.category` ← `category|kategori`; `item.type` ← `type|task_type`.

13. **Block 13 — Column "Faskes"**
    - Selector: `td[data-label="Faskes"] .task-context-link` (289-304). Click → `openHospitalDetail(item)` → `routes.App.RumahSakit?detail=<id>` (1016-1020).
    - Response mapping: `item.hospital` ← `hospital_name|company_name`; link id = `item.hospitalId` (← `company_id|hospital_id`) resolved via `hospitalStore.items` fallback by name.

14. **Block 14 — Column "Kontak" (multi contact badge)**
    - Selector: `td[data-label="Kontak"] .task-contacts` (307-321).
    - Response mapping: list from `item.contacts[]` normalized by `pickTaskContacts()` from any of `contacts | project_contacts | deal_contacts | contact_list | contact_names` (`store/task.ts:219-252`). Each contact: `{name, phone, isOwnContact, ownerName}` driven by `is_own_contact` and `contact_owner_name`. Primary label = first `contact.name`; `+N kontak` badge for remainder.

15. **Block 15 — Column "Peluang"**
    - Selector: `td[data-label="Peluang"] .project-badge` (323-328).
    - Response mapping: `item.projectName` ← `projects_name|project_name|projectName` (from `normalizeTask`).

16. **Block 16 — Column "Waktu Kunjungan"**
    - Selector: `td[data-label="Waktu Kunjungan"] .task-schedule` (330-336).
    - Response mapping: `item.scheduledAt` ← `waktu_kunjungan|scheduled_at|scheduledAt|due_date`. Rendered via `formatDate()` / `formatTime()` (Intl id-ID).

17. **Block 17 — Column "Owner"**
    - Selector: `td[data-label="Owner"] .owner-label` (338-343).
    - Response mapping: `item.owner` ← `owner_name|assigned_name|created_by_name|leader_name|owner|assigned_id|created_by`. If pure digits, `resolveTaskOwners()` cross-refs `projectStore.lookups.owner` then falls back to `GET /api/tasks/assignedto` (`store/task.ts:711-755`).

18. **Block 18 — Column "Pipeline" (stageFrom → stageTo)**
    - Selector: `td[data-label="Pipeline"] .pipeline-change .pipeline-badge` (345-353).
    - Response mapping: `item.stageTo` ← `pipeline_stage|stageTo|stage_to`; `item.stageFrom` ← `stageFrom|stage_from`. Color via `projectStageColor(stageTo)`.

19. **Block 19 — Column "Catatan" & product chips**
    - Selector: `td[data-label="Catatan"] .task-notes` + `.task-products` (355-365).
    - Response mapping: `item.description` ← `description|notes|keterangan`; products from `item.products[]` or literal "Tidak terkait produk" when `item.unrelatedProduct` is true (← `unrelatedProduct|unrelated_product`).

20. **Block 20 — Column "Aksi" — "Detail" button**
    - Selector: `.task-detail-button` (369-376). Same as Block 12 — pushes `?detail=<id>`.

21. **Block 21 — Column "Aksi" — Delete icon (visible when `canDeleteTask`)**
    - Selector: `.task-delete-button` (377-396). Click → `store.warningAlert(index)` → SweetAlert confirm → `store.deleteTask(id)`.
    - Method & endpoint: `POST /api/tasks/input` with body `{ choice: 'd', id, due_date: '<today>' }` (store `deleteTask`, `store/task.ts:1201`). The dummy `due_date` is required because BE validation rejects non-string empty values. On success calls `fetchTasks()` again.

22. **Block 22 — Pagination footer**
    - Selector: `.card-footer .pagination-actions` (423-467). `currentTaskPage` is client-side slicing of `filteredTasks` by `TASKS_PER_PAGE=10`; **does not** re-hit server (all pages pulled upfront by the auto-page-loop in `fetchTasks`).

Capture plan — list state:
- Visit `/crmAdmin/task` with session logged in. Wait for `GET /tasks` and `GET /tasks/filters` to resolve.
- Screenshot full page.
- Open the Filter popover ("Filter" button); screenshot panel open with the 4 dropdowns.
- Type a term in search input (e.g. "demo"); screenshot filtered table.
- Click a period chip (e.g. "Mingguan"); screenshot.
- Hover a row to show pointer; click Detail — this produces a navigation capture (see detail section).

---

## /crmAdmin/task — Task "Tambah" modal (state: open, empty)

Opened by clicking `.add-task-header-button` (Block 9). Rendered by `src/module/task/NewTask.vue` (taskType chosen by `SalesTaskForm` / `AppSpecialistTaskForm`). On modal show, `useTaskFormTarget()` guarantees `store.fetchTaskFormLookups()` has been called.

### Blocks

1. **Block 1 — Dropdown "Peluang" (Sales) / "Serial Number" (App Specialist)**
   - Selector: `Select v-model="form.project"` (line 191-213 of `NewTask.vue`).
   - Method & endpoint: `GET /api/tasks/project` (initial `limit=100` from `fetchTaskFormLookups`, store 660). Remote-search emits `@search` → `store.searchTaskPeluang(term)` → `GET /api/tasks/project?search=<term>&limit=100` (store 562).
   - Response mapping: `data.projects|data.list[]` → `lookups.peluang[].{value=id, label=project_name, companyId, companyName, contactId, contactName, divisionCode, divisionName, productNames, productCodes, stageName}` (store `mapPeluangOptions` 521-538).

2. **Block 2 — Dropdown "Faskes" (locked when peluang chosen)**
   - Selector: `Select v-model="form.hospital"` (229-238).
   - Method & endpoint: `GET /api/tasks/faskes` (fetched by `fetchTaskFormLookups`, store 657).
   - Response mapping: `data.faskes|data.list[]` → `lookups.faskes[].{value=company_id, label=company_name, address}` (store 663-670).

3. **Block 3 — Dropdown "Kontak Person" (multi-select)**
   - Selector: `Select :multi-select="true" v-model="form.contact"` (248-257).
   - Method & endpoint: `GET /api/tasks/contacts` (fetched by `fetchTaskFormLookups`, store 658). Recalled with `{ company_id }` after a faskes is picked via `store.fetchTaskContacts(companyId)` (store 629-640).
   - Response mapping: `data.contacts|data.list[]` → `lookups.contact[].{value=id, label=name|full_name, phone}` (store `mapContactOptions` 612-621).
   - Multi-produk / multi-kontak note: FE stores the entire chip array in `selectedContacts`, and on submit joins only names/phones into CSV `payload.contact` / `payload.contactPhone` (see submit payload section below). The id-array is **not yet** sent to BE — see "project_task_contact_table" memory: pivot save-path is controller+SP side; FE still sends CSV.

4. **Block 4 — "Tanggal dan Waktu Kunjungan" (date + hour + minute)**
   - Selector: `#<modalId>-task-date`, `#<modalId>-task-hour`, `#<modalId>-task-minute` (272-318). Combined into `form.scheduledAt` (YYYY-MM-DDTHH:MM).
   - No network on input.

5. **Block 5 — Dropdown "Divisi" (multi when no peluang)**
   - Selector: `Select v-model="form.divisions"` (334-345).
   - Method & endpoint: `GET /api/tasks/divisi` (`fetchTaskFormLookups`, store 659).
   - Response mapping: `data.divisi|data.list[].{value,label}` → `lookups.divisi` via `normalizeOptions` (store 674).

6. **Block 6 — Dropdown "Product" (multi, remote search, filtered by divisi)**
   - Selector: `Select :multi-select="true" v-model="form.products"` (359-382). `@search="onProdukSearch"`.
   - Method & endpoint: `GET /api/tasks/produk?divisi=<CSV KodeDevisi>&search=<term>&codes=<CSV KodeBrg>&limit=1000` via `store.searchTaskProduk()` (store 591-600).
   - Response mapping: `data.produk|data.list[]` → `lookups.produk[].{value=KodeBrg, label=NamaBrg, divisiCode=KodeDevisi}` (store `mapProdukOptions` 509-518).

7. **Block 7 — Checkbox "Tidak Terkait Produk Tertentu"**
   - Selector: `#<modalId>-unrelated-product` (388-399). Replaces product dropdown with `unrelated_product=1` flag at submit.

8. **Block 8 — Pipeline Peluang box (Sales + hasProject)**
   - Selector: `.pipeline-box .new-stage Select` (405-429). Options from `stageOptions` local constant.
   - On submit this triggers `syncProjectStage(projectId, stageSlug)` → **`POST /api/projects/input` (choice='u')** via `projectStore.updateProject` to rewrite `m_projects` row (store 1049-1073). No separate stage endpoint.

9. **Block 9 — Serial Number (App Specialist, no peluang)**
   - Selector: `#<modalId>-task-serial-number` (446-459). `v-model="form.serialNumber"` → `payload.serialNumber`.

10. **Block 10 — Notes textarea**
    - Selector: `#<modalId>-task-notes` (483-489). `v-model="form.notes"` → `payload.notes` (becomes `description` in BE request).

11. **Block 11 — Live Photo (camera capture)**
    - Selector: `.evidence-box` camera buttons (494-614). Produces `form.photo: File` + `payload.photoName`. Not uploaded separately — attached as the `photo` field to the main create/update `FormData`.

12. **Block 12 — GPS captureLocation button**
    - Selector: `.evidence-box` GPS button (619-658).
    - Side-effect endpoint: **reverse geocode** via `src/services/geocoding.ts` (3rd-party / BE geocode utility) populates `form.locationAddress`.
    - Submit uses `payload.latitude`, `payload.longitude`, `payload.locationAccuracy`, `payload.locationAddress`.

13. **Block 13 — "Simpan Tugas <Sales|App Specialist>" button (submit)**
    - Selector: `form.needs-validation button[type=submit]` (694-699). Handler: `submitTask` → `taskStore.createTask(payload)`.
    - Method & endpoint: `POST /api/tasks/input` (multipart FormData via `api.postForm`, store 996).
    - Full payload (built by `buildTaskRequestData`, store 300-357; FormData keys stringified):
      ```
      choice               = "i"
      id                   = ""              // null on create
      task_id              = ""
      task_name            = <form.taskName>
      project_id           = <form.hasProject ? selectedProject.id : null>
      description          = <form.notes || null>
      assigned_id          = <payload.assignedId ?? authStore.user.id>
      due_date             = <scheduledAt -> "YYYY-MM-DD HH:MM:SS">
      priority             = null
      progress             = null
      status_id            = null
      created_by           = <authStore.user.id>
      has_project          = 1|0
      project_name         = <selectedProject.label | "">
      hospital_name        = <selectedCompanyLabel | "">
      contact_person       = <CSV of selectedContacts.label>     // multi-kontak joined names
      contact_phone        = <selectedContactPhone CSV>
      division             = <CSV of selectedDivisions.label>    // multi-divisi joined
      unrelated_product    = 1|0
      product              = unrelatedProduct ? "Tidak terkait produk" : <CSV NamaBrg>
      product_items        = JSON.stringify([{kode, nama}, ...])  // multi-produk for task_barangs
      pipeline_stage_from  = <project.status | "">
      pipeline_stage       = <form.pipeline.selected.value | "">
      category             = <form.category.label>
      type                 = "sales" | "app-specialist"
      serial_number        = <form.serialNumber | null>
      assigned_name        = <form.owner | null>
      photo_path           = <photoName | null>
      has_live_photo       = 1|0
      gps_coordinates      = "<lat>,<lng>" | null
      location_accuracy    = <number|null>
      location_address     = <string|null>
      comments             = null
      photo                = <File>  // when captured
      ```
    - Response mapping: `data.task | data.result` → `extractItem()`. Store then re-runs `fetchTasks()` and locates the new row by id or `title+projectId` (store 998-1008).
    - FCM wiring: there is **no explicit "comment-posted" push trigger from this submit path**. Device-token registration is done once per session via `notificationStore.registerToken(token)` → `POST ${VITE_FCM_TOKEN_ENDPOINT ?? '/fcm/device-token'}` body `{ token, platform: 'web' }` (`store/notification.ts:60,256`). Backend-driven push for task events arrives through FCM SW → `listenForegroundMessages()` → `refreshNotifications()` on `GET /api/notifications`.

Capture plan — Tambah (empty):
- Open list, click "Buat Tugas Baru". Await `GET /tasks/faskes`, `GET /tasks/contacts`, `GET /tasks/divisi`, `GET /tasks/project?limit=100` (all parallel from `fetchTaskFormLookups`).
- Screenshot modal before any input.
- Focus Peluang dropdown, type 2 chars → captures `GET /tasks/project?search=...`.
- Pick one divisi → Product remote-search auto-fires `GET /tasks/produk?divisi=...&limit=1000`. Screenshot options panel.

---

## /crmAdmin/task — Task "Edit" modal (state: open, prefilled)

Same modal component (`NewTask.vue`) — `isEditing` is true when `props.task` exists. Opened from either (a) `TaskDetail.vue` edit button (`data-bs-target="#sales-task-modal"|"#app-specialist-task-modal"`, line 20-22) or (b) a direct open on list page (current code only has Tambah).

### Blocks

1. **Block 1 — All prefilled inputs listed in the Tambah section**
   - Prefill source: `taskStore.selectedItem` / `TaskDetails` passed through `:task` prop of `SalesTaskForm` / `AppSpecialistTaskForm` (`TaskDetailPage.vue:19-28`). `NewTask.vue` syncs form state from this prop on open.
   - Lookups still invoked once: on open the component ensures `fetchTaskFormLookups()` has been called (same endpoints as Tambah).

2. **Block 2 — Product dropdown remote-fetch with `codes` param**
   - On open with hasProject, `onProdukSearch`/initializer calls `store.searchTaskProduk({ divisiCodes, codes })` where `codes` is the CSV of stored `KodeBrg` so previously-saved products survive the limit truncation (store 582-609). Request: `GET /api/tasks/produk?divisi=<CSV>&codes=<CSV>&limit=1000`.

3. **Block 3 — "Simpan Perubahan" button**
   - Selector: `button[type=submit]` reading "Simpan Perubahan" (696-699).
   - Method & endpoint: `POST /api/tasks/input` (multipart) with **choice='u'** and `id=<task.id>` and `task_id=<task.id>` (store `updateTask` → `buildTaskRequestData(payload, userId, 'u', payload.id)`, store 1088). All other payload keys identical to create.
   - Response: store re-runs `fetchTasks()` and resolves `salesTasks.value.find(t.id===payload.id)`. Also triggers `syncProjectStage` when `payload.projectId && payload.stageTo`.

Capture plan — Edit (prefilled):
- From list, click a row's Detail button. Wait for `GET /tasks/fetchtaskbyid?id=<id>`.
- Click the "Edit Tugas" button inside `TaskDetail.vue` header. Modal opens prefilled.
- Screenshot the modal with populated fields. Then change one product and one contact → screenshot.
- Submit → capture `POST /tasks/input` with `choice=u`.

---

## /crmAdmin/task?detail=<id> — Task Detail (mounts TaskDetailPage.vue)

Mount path: `src/pages/task/Task.vue:31-34` creates `detailId` from `route.query.detail` → `TaskDetailPage.vue` (`props.taskId`). On mount `loadTask()` calls `taskStore.fetchTaskById(props.taskId)` and, optionally, merges with the list row already in `currentTask.value?.data` via `mergeTaskDetail()` (`TaskDetailPage.vue:63-96`).

Inside `TaskDetail.vue`, comments auto-load on `watch(task.id, loadComments, {immediate:true})`.

### Blocks

1. **Block 1 — Header card (title, owner, task-type badge, Edit button)**
   - Selector: `section.task-name-card` (`TaskDetail.vue:4-28`).
   - Method & endpoint: `GET /api/tasks/fetchtaskbyid?id=<id>` via `api.getbydata('tasks/fetchtaskbyid', { id })` (store `fetchTaskById` 885).
   - Response mapping: `data.task | data.result` → `normalizeTask(raw)` then owner/project resolution. UI fields: `task.title`, `task.owner`, `taskTypeLabel` from `task.kind` (`sales` or `app-specialist`).

2. **Block 2 — "Edit Tugas" button**
   - Selector: `.edit-task-button[data-bs-target=#sales-task-modal|#app-specialist-task-modal]` (17-26). Opens the Edit modal (see above).

3. **Block 3 — "Detail Tugas …" grid (Kategori, Owner, Status Peluang, Faskes, Waktu Kunjungan, Pipeline/Serial, Product)**
   - Selector: `.detail-card .detail-grid .detail-field` (39-161).
   - Response mapping (all from `task.*`, normalized via `normalizeTask`):
     - Kategori ← `category|kategori`
     - Owner ← `owner_name|assigned_name|created_by_name|…`
     - Status Peluang ← derived from (`task.projectId || task.projectName`)
     - Nama Peluang → `router-link` to `routes.Project.ProjectDetailsV2?id=<projectId>&backTo=<current>` (433-440).
     - Faskes ← `hospital_name|company_name`
     - Waktu Kunjungan ← `scheduledAt`
     - Pipeline (Sales) ← `task.stageTo` (label via `projectTab`)
     - Serial Number (App Specialist) ← `task.serialNumber`
     - Divisi tags ← `task.divisions[]`
     - Product ← `task.unrelatedProduct ? "Tidak terkait produk" : task.products.join(', ')`

4. **Block 4 — Panel/list "Kontak Person" (multi-kontak cards)**
   - Selector: `.detail-field--wide .task-contact-grid .task-contact-card` (101-137).
   - Response mapping: `task.contacts[]` from `normalizeTask → pickTaskContacts` (sources `contacts|project_contacts|deal_contacts|contact_list|contact_names`, store 219-252). Per-card fields: `contact.name`, `contact.phone` (with `tel:` link when `isOwnContact`), `contact.isOwnContact`, `contact.ownerName`.
   - Memory note (project_task_contact_table): pivot `task_contact` holds multiple contacts per task. Detail already reflects this when backend returns the pivot.

5. **Block 5 — Panel "Product" (multi-produk from task_barangs)**
   - Selector: `.detail-field--wide strong` showing `productLabel` (158-160).
   - Response mapping: `task.products[]` — in `normalizeTask`, `toStringArray(pick(raw, 'products', 'product'))` (store 164-178, 421). Backend can send either an array (from `task_barangs`) or a CSV string; FE handles both. `task.unrelatedProduct` ← `unrelated_product|unrelatedProduct`.

6. **Block 6 — Notes block**
   - Selector: `.detail-notes div` (163-168).
   - Response mapping: `task.description` ← `description|notes|keterangan`.

7. **Block 7 — Evidence: Live Photo preview**
   - Selector: `.evidence-grid .evidence-preview img` (186-198).
   - Response mapping: `task.photoUrl` ← `toAbsoluteImageUrl(photoUrl|photo_url|photo_path|live_photo_url|live_photo)` (store 428-437). `task.photoName` ← `photoName|photo_name|deriveFileName(photo_path)`.

8. **Block 8 — Evidence: GPS map (GoogleMapView)**
   - Selector: `.evidence-preview.evidence-map` (200-221).
   - Response mapping: `taskLocation = { lat: task.latitude, lng: task.longitude }` from `latitude`/`longitude` or the split of `gps_coordinates` (store 382-384, 438-440). "Buka peta" href: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`.
   - Address: `task.locationAddress` ← `locationAddress|location_address|address_location`.

9. **Block 9 — Comment thread (list)**
   - Selector: `.comment-card .comment-list .comment-item` grouped by `commentGroups` computed (249-310).
   - Method & endpoint: `GET /api/tasks/comments?id=<taskId>` via `fetchTaskComments(taskId)` (`services/taskCommentService.ts:48-50`, backed by `api.getbydata('/tasks/comments', { id })`).
   - Response mapping: `response.data.data[]: TaskComment` fields:
     - `comment.id`, `comment.author`, `comment.author_id`, `comment.message`, `comment.created_at`, `comment.frmdvc` (`APK`/`WEB` — defaulted to `APK` for legacy rows, service line 41).
     - Grouping logic groups consecutive messages by same `author_id` + `frmdvc` within 2 minutes. Own messages branch to the right-aligned bubble with delete button; others show avatar + author name.
     - Avatar initials via `initials(group.messages[0].author)`.
   - Source chip (`comment-source--apk` vs `comment-source--web`) comes from `comment.frmdvc`.

10. **Block 10 — Comment input form**
    - Selector: `form.comment-form input + button[type=submit]` (312-323).
    - Method & endpoint: `POST /api/tasks/comments` body `{ id: <taskId>, message }` via `addTaskComment(taskId, message)` (service 54-59). Returns the refreshed `data.data[]` which replaces `comments` state.
    - FCM wiring: there is **no direct FCM call here from the form**. Push-notification delivery is handled server-side (BE `FcmService` referenced in memory `project_fcm_push_setup`), and the recipient's browser picks it up via the service worker → `listenForegroundMessages` → `refreshNotifications()` (`GET /api/notifications`). Token registration happens globally on sign-in via `notificationStore.registerToken()` → `POST /fcm/device-token { token, platform: 'web' }` (`store/notification.ts:256`). Logout triggers `DELETE /fcm/device-token { token }` (ibid 274-281, hooked from `auth.ts:305`).

11. **Block 11 — Comment delete icon (own comment)**
    - Selector: `.comment-delete` (262-271).
    - Method & endpoint: `POST /api/tasks/comments/delete` body `{ id: <taskId>, comment_id }` via `deleteTaskComment` (service 63-71). Response replaces `comments` with the refreshed list.
    - Confirmation: SweetAlert before call (`handleDelete` 531-554).

12. **Block 12 — Footer "Download PDF"**
    - Selector: `.task-detail-footer .download-button` (327-340).
    - Method & endpoint: **no network** — triggers `window.print()` which the component's `@media print` section narrows to `.task-detail-shell` only (lines 1471-1498). Visible only when `canExportTask` is true.

Capture plan — Detail:
- From list, click a row's Detail button → URL becomes `/crmAdmin/task?detail=<id>`.
- Wait for `GET /tasks/fetchtaskbyid?id=<id>` and `GET /tasks/comments?id=<id>` to resolve.
- Scroll to fully render the detail card (header, grid, contacts, evidence, comments).
- Add one comment → capture `POST /tasks/comments`.
- If any comment belongs to the logged user, click its trash icon and confirm → capture `POST /tasks/comments/delete`.
- Screenshot top of page (header card) and bottom (comments + PDF button).

---

## Summary Index of Endpoints (module Tugas)

| Endpoint | Verb | Called from | Purpose |
|---|---|---|---|
| `/tasks` | GET | `TaskList` (via `fetchTasks`) | List tasks (auto-pages) |
| `/tasks/fetchtaskbyid` | GET | `TaskDetailPage` (via `fetchTaskById`) | Detail payload |
| `/tasks/input` | POST (multipart) | `NewTask` (via `createTask` / `updateTask` / `deleteTask`) | CUD with `choice` i/u/d, carries `product_items`, `division`, `contact_person` CSV |
| `/tasks/filters` | GET | `TaskList.onMounted` | Dropdown options for divisi/faskes/cabang/owner |
| `/tasks/faskes` | GET | Form `fetchTaskFormLookups` | Faskes options |
| `/tasks/contacts` | GET | Form open + `fetchTaskContacts(companyId)` | Kontak options (filtered by faskes) |
| `/tasks/divisi` | GET | Form `fetchTaskFormLookups` | Divisi options |
| `/tasks/produk` | GET | Form remote-search `searchTaskProduk` | Produk per divisi |
| `/tasks/project` | GET | Form remote-search `searchTaskPeluang` | Peluang options |
| `/tasks/assignedto` | GET | `resolveTaskOwners` fallback | Resolve numeric owner ids to names |
| `/tasks/status`, `/tasks/priority` | GET | `fetchTaskLookups` (not currently invoked in list/detail paths, kept for completeness) | Status & priority options |
| `/tasks/comments` | GET / POST | `TaskDetail` comment thread + input | Load / add comments |
| `/tasks/comments/delete` | POST | `TaskDetail` comment delete | Remove own comment |
| `/fcm/device-token` (`VITE_FCM_TOKEN_ENDPOINT`) | POST / DELETE | `notificationStore.registerToken` / `unregisterToken` (global, after login/logout) | FCM token registration per device |
| `/notifications`, `/notifications/unreadcount`, `/notifications/{id}/read`, `/notifications/markallread` | GET / PATCH | Notification bell (shared) — receives comment push events | Inbox refresh after push |

---
