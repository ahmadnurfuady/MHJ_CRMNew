# UI → API Mapping — Peluang / Project & Detail (Sub-Agent 3)

Base URL (Axios): `https://mhjcrmapi.siapsoft.com/api` (resolved in `src/api/index.ts`). All verbs below are relative to that root. `api.getbydata(path, params)` appends `params` as query string on GET; `api.postForm(path, FormData)` sends multipart.

---

## Router summary (verified from `src/router/index.ts` + `src/router/routes.ts`)

| Request path | Route name | Component rendered |
|---|---|---|
| `/crmAdmin/peluang` | n/a | **redirect →** `/crmAdmin/hospitals` (Faskes). Not a peluang page; superseded. |
| `/crmAdmin/Projects` + `/crmAdmin/projects` | n/a | redirect → `/crmAdmin/Projects/list` |
| `/crmAdmin/Projects/list` (alias `/crmAdmin/projects/list`, `/project/project_list`) | `Project List` | `src/pages/project/ProjectList.vue` |
| `/crmAdmin/projects-pipeline` (alias `/crmAdmin/deals`, `/app/kanban_board`) | `KanbanBoard` | `src/pages/kanbanBoard/KanbanBoard.vue` — **static demo kanban**, no project API wiring |
| `/crmAdmin/Projects/details` (alias `/crmAdmin/projects/details`, `/project/project_details`) | `Project Details` | `src/pages/project/ProjectDetailsV2.vue` (NOT the legacy `ProjectDetails.vue`) |
| `/crmAdmin/Projects/details-v2` (alias `/crmAdmin/projects/details-v2`) | `Project Details V2` | `src/pages/project/ProjectDetailsV2.vue` |
| `/project/project_create` | `ProjectCreate` | `src/pages/project/ProjectCreate.vue` → `src/module/project/projectCreate/ProjectCreate.vue` |
| `/crmAdmin/Projects/edit` | `ProjectEdit` | same `ProjectCreate.vue` (edit mode via `?id=`) |

The Pinia store that orchestrates all of the above is `src/store/project.ts` (`useProjectStore`). The `ENDPOINT` constant there is `'project'` → every call lives under `/api/project/*`. The order-tracking / PO Customer / Surat Pesanan helpers live in `src/services/projectOrderService.ts`. Comments use `src/services/commentService.ts` (`/api/history`, `/api/history/inputnote`). Activity timeline uses `src/services/activityLogService.ts` (`/api/activity-logs`).

Permission gate: `canProject('tambah' | 'koreksi' | 'hapus')` from `src/module/project/projectPermission.ts` — purely client-side; does not change endpoints.

Backend SP references mentioned in code/comments:
- List+ringkasan → `sp_view_listproject_v2` (BE mirrored into response fields `ringkasan`, `stages[]`, `deals[]`).
- Detail → sp that returns `detail` object with `barangs[]`, nested `contacts[]`, plus `taskassoc[]` and `comments[]` subsets. The FE consumes the response as `data.detail`, `data.taskassoc`.
- `/project/ownercandidates` → sp walks `jabatan` hierarchy.
- `/project/faskes` → `sp_view_listhospital_v2` (per comment in store, filtered by user scope).
- Order tracking → `P_order_tracking` + `m_order_milestones` (per `OrderStatusPanel.vue` comment).

---

## /crmAdmin/Projects/list — Daftar Peluang (state: default/no query)

Page component: `src/pages/project/ProjectList.vue`.

Boot sequence from `onMounted` (ProjectList.vue:317-325):
1. `projectStore.fetchProjectSummary()` → GET `/api/project` (store L523).
2. `fetchWonMissingRequirements()` → GET `/api/project/wonmissingrequirements` (service L125).

### Blocks

1. **KPI "Total Peluang"**
   1. Block#: 1
   2. Block name: Card ringkasan total peluang (aktif/lost count)
   3. Selector: `.pipeline-overview .overview-card--total` (template L37-47)
   4. Method/endpoint: `GET /api/project` (via `api.getbydata('project', {})`, no params)
   5. Request payload: none
   6. Response mapping:
      - `ringkasan.total_peluang` → store `ringkasan.totalPeluang` → `summaryTotal` (L526) → `formatTotal(summaryTotal)` strong
      - `ringkasan.total_aktif` → `activeProjectCount` (L527) → "{N} aktif"
      - `ringkasan.total_lostcancel` → `lostProjectCount` (L528) → "{N} lost/cancel"

2. **KPI "Nilai Peluang"**
   1. Block#: 2
   2. Block name: Card total nilai pipeline
   3. Selector: `.overview-card .pipeline-total-value` (L49-55)
   4. Method/endpoint: `GET /api/project` (same call as block 1)
   5. Request payload: none
   6. Response mapping: `ringkasan.total_value` → `pipelineTotal` (L502) → `formatMoney()`

3. **Komposisi peluang (bars + legend)**
   1. Block#: 3
   2. Block name: Komposisi nilai per tahap
   3. Selector: `.overview-card--composition .pipeline-composition` and `.composition-legend` (L57-83)
   4. Method/endpoint: `GET /api/project` (same call)
   5. Request payload: none
   6. Response mapping:
      - Each span flex from `stages[].value` / `stages[].jumlah` → `stageCards[].totalValue`, `stageCards[].quantity` (store L489-496; ProjectList L511-524)
      - Legend "Terbesar" ← `ringkasan.stage_terbanyak.stage_name` (`dominantStage.title`, L531-540)
      - Legend "Aktif" ← `ringkasan.value_aktif` → `activePipelineValue` (L529)
      - Legend "Lost/Cancel" ← `ringkasan.value_lostcancel` → `lostPipelineValue` (L530)

4. **Reminder "Segera buat data pelanggan"**
   1. Block#: 4
   2. Block name: Banner peluang Win yang kurang dokumen
   3. Selector: `button.opportunity-reminder` (template L88-110) + SweetAlert list `.win-reminder-project[data-project-id]`
   4. Method/endpoint: `GET /api/project/wonmissingrequirements`
   5. Request payload: none
   6. Response mapping (service L111-128):
      - `data[].project_id` → card `data-project-id`
      - `data[].project_name` (fallback `projects_name`) → `strong` nama peluang
      - `data[].company_name` → `small` faskes
      - `data[].missing[]` → `wonMissingRequirements[project.id]` (badge merah di card list)
      - `data[].missing_customer === true` → masuk ke `missingCustomerProjects` (reminder banner visibility)

5. **Tab strip tahap peluang (All + 7 stage cards)**
   1. Block#: 5
   2. Block name: Stage cards (count + total nilai per tahap)
   3. Selector: `.stage-card-strip .stage-card` (one per tahap, L195-226)
   4. Method/endpoint: `GET /api/project` (same bootstrap call, no stage filter param — FE partitions)
   5. Request payload: none (stage selection updates URL `?stage=`; still no new API call)
   6. Response mapping: `stages[].status` (slugified) matches `projectTab[].value`; per-card strong = `stage.stageName` (`stages[].stage_name`), em count = `stages[].jumlah`, bottom value = `stages[].value`

6. **Search box (BE search)**
   1. Block#: 6
   2. Block name: Input pencarian peluang (debounced 400ms)
   3. Selector: `#project-search-input` (template L134-140)
   4. Method/endpoint: `GET /api/project?page=1&per_page=1000&search={q}` (`searchProjects`, store L552-556)
   5. Request params: `page=1`, `per_page=1000`, `search=<trimmed input>`
   6. Response mapping: `data.deals[]` / `data.projects[]` / `data.companies[]` → `normalizeProject()` → `searchResults.value` (ProjectList L574, L594)

7. **Owner filter dropdown**
   1. Block#: 7
   2. Block name: Filter pemilik peluang
   3. Selector: `select.owner-filter` (L157-170)
   4. Method/endpoint: no new call; options derived FE-side from in-memory `summaryItems[].ownerName` (`ownerOptions`, L541-549)
   5. Request payload: n/a
   6. Response mapping: filter on `project.ownerName` only

8. **Daftar kartu peluang (board / list grid)**
   1. Block#: 8
   2. Block name: Grid kartu peluang (component `ProjectDetails.vue` in `projectList/`)
   3. Selector: `.project-grid--list .opp-card` rows or board columns (L243-269)
   4. Method/endpoint: `GET /api/project` (block 1 call provides rows; or `/api/project?search=` when `searchQuery` non-empty)
   5. Request payload: none
   6. Response mapping per card (see `normalizeProject` in store L281-395 and projectList/ProjectDetails.vue template):
      - `deals[].id` → `project.id` / router `?id=`
      - `deals[].deal_name` / `projects_name` → `project.projectName` / `dealName` → `.opp-list-project-header strong`
      - `deals[].stage_name` / `pipeline_name` → `project.stageName` → `.opp-stage-pill`
      - `deals[].pipeline_id` / `stage_id` → `project.stageId`
      - `deals[].company_name` / `hospital_name` → `project.companyName` → `.opp-list-cell--hospital strong`
      - `deals[].address` → `project.address` → `.opp-list-cell--address`
      - `deals[].expected_close_date` → `project.expectedCloseDate` → `.opp-estimate-pill`
      - `deals[].amount_value` / `project_value` / `deal_value` → `project.amountValue` → `.opp-list-cell--value strong`
      - `deals[].owner_name` / `leader_name` → `project.ownerName` → `.opp-card__owner strong`
      - `deals[].created_by_name` → `project.createdBy` → "Dibuat oleh"
      - `deals[].updated_by_name` → `project.updatedBy` → "Diperbarui oleh"
      - `deals[].created_at`, `deals[].updated_at` → audit dates
      - `deals[].stalled_days` → `.opp-stalled-badge--*` color classes; also drives `expiringProjects` warning (L495-499)
      - `deals[].contacts[]` (array) → `project.contacts[]` → `.opp-list-contact__items`
      - Red requirement badge: `wonMissingRequirements[project.id]` strings from block 4

### Capture plan (Playwright)

- Navigate to `/crmAdmin/Projects/list`.
- Wait for `.pipeline-overview .overview-value-row strong` to contain non-zero digits (summary loaded).
- Expect 2 XHRs: `GET /api/project` and `GET /api/project/wonmissingrequirements`.
- To capture block 6: focus `#project-search-input`, type `"rsud"`, wait 500ms → 1 debounced `GET /api/project?search=rsud&page=1&per_page=1000`.
- To capture a stage-filtered view (no new XHR; just URL): click a `.stage-card` other than "All".

---

## /crmAdmin/Projects/list?stage={status} — Same page, stage pre-selected

Same endpoints as default state. URL query `stage` ∈ {closed_won, closed_lost, closed_cancel, qualified, presentation_demo, quotation, negotiation} (set via `selectStage` → `activeTab` watcher, L478-492). No new XHR; filtering done in `applyFilters` (L559-567).

### Capture plan
- Navigate directly to `/crmAdmin/Projects/list?stage=closed_won`; assert `.stage-card.active strong` text == "Closed Won".

---

## /crmAdmin/projects-pipeline — Kanban Pipeline (static)

Page: `src/pages/kanbanBoard/KanbanBoard.vue` imports `DefaultDemo.vue`, `CustomBoards.vue`, `APIBoard.vue` from `@/module/kanban/`. None call the project API. The kanban data is static demo content from the Riho template — NO project store or `/api/project` requests fire.

### Capture plan
- Navigate to `/crmAdmin/projects-pipeline`; expect zero XHRs matching `/api/project*`.

---

## /crmAdmin/Projects/details?id={id} — Detail Peluang (ProjectDetailsV2.vue)

Page: `src/pages/project/ProjectDetailsV2.vue`. Boot in `loadProject` (L831-852), watch on `route.query.id` immediate.

Boot XHRs:
1. `projectStore.fetchProjectById(id)` → `GET /api/project/fetchprojectbyid?id={id}` (store L564-583). Response shapes used: `data.detail` (header + arrays), `data.taskassoc` (tasks).
2. If detail resolves to Won state, child `WonProjectDocuments` loads attachments (IndexedDB only; no API — see `src/services/projectDocumentStorage.ts`).
3. When user opens "Aktivitas" tab: `ActivityTimeline` triggers `fetchUnifiedTimeline('m_projects', id, 100)` → `GET /api/activity-logs?entity_name=m_projects&entity_id={id}&limit=100` (activityLogService L59-70); `loadComments()` triggers `GET /api/history?noteable_type=project&noteable_id={id}` (commentService L54-64).
4. "Status Pesanan" tab only visible after Won sales-order uploaded; opens via `OrderStatusPanel` → `fetchOrderTracking(projectId)` → `GET /api/project/ordertracking/{id}`.

### Blocks

1. **Header — Nama peluang**
   1. Block#: 1
   2. Block name: Judul peluang
   3. Selector: `.opportunity-header-card h1` (template L31)
   4. Method/endpoint: `GET /api/project/fetchprojectbyid?id={id}`
   5. Request params: `id={id}`
   6. Response: `data.detail.deal_name`

2. **Header — Badge pipeline stage**
   1. Block#: 2
   2. Block name: Stage pill (warna dinamis)
   3. Selector: `.opportunity-badge.stage-badge` (L33-35)
   4. Method/endpoint: same `fetchprojectbyid`
   5. Request params: `id={id}`
   6. Response: `data.detail.stage_name` → label; color from `projectStageColor()`

3. **Header — Badge divisi + prioritas + stage duration**
   1. Block#: 3
   2. Block name: Chip row (division/priority/stage duration)
   3. Selector: `.opportunity-header-card .badge-list` (L32-43)
   4. Method/endpoint: same
   5. Response:
      - `data.detail.division_name` → chip divisi
      - `data.detail.priority` → "Prioritas {n}" chip
      - `data.detail.stage_entered_at` (fallback `stage_changed_at`, `pipeline_entered_at`, `status_changed_at`, `updated_at`, `created_at`) → `stageDuration` text (L569-587)

4. **Edit button (jika permission)**
   1. Block#: 4
   2. Block name: Tombol pensil → `routes.Project.ProjectEdit`
   3. Selector: `.header-edit-button` (L21-28)
   4. Method/endpoint: no XHR; navigates to `/crmAdmin/Projects/edit?id={id}`
   5. Response: n/a

5. **WonProjectDocuments banner (only Won stage)**
   1. Block#: 5
   2. Block name: Dokumen peluang (PO Customer / Surat Pesanan menus)
   3. Selector: `.won-document-actions` with `<details class="document-menu">` (WonProjectDocuments.vue L2-68)
   4. Methods/endpoints:
      - On submit "Isi Form Data Pelanggan" → `POST /api/project/pocustomer` (service L56-59, invoked L969)
      - On submit "Buat/Upload Surat Pesanan" → `POST /api/project/suratpesanan` as multipart (service L71-87, invoked L971 / L564)
      - On load it also reads IndexedDB (no XHR) via `getProjectDocuments(projectId)`
   5. Payloads:
      - PO Customer: JSON body per `poCustomerPayload()` (WonProjectDocuments L860+). Keys documented inline include `documentDate, customer, itemType, salePrice, itemComposition, totalSalePrice, discount, netBeforeTax, vat, shippingCostBearer, insuranceCostBearer, roomPreparation, installation, deliveryDeadline, phone, address, shippingAddress, billingAddress, fax, mobile, dueDatePayment, downPayment, remainingPayment, salesDirectorName, areaManagerName, productSpecialistName, marketingName, warranty`.
      - Surat Pesanan (FormData): `documentNumber, documentDate, customer, address, contact, …` + `file` (Blob).
   6. Response: `{ data, exists }` (see `fetchPoCustomer` / `fetchSuratPesanan` L62, L90); server echo stored to IndexedDB.

6. **Tab bar — Info / Aktivitas / Status Pesanan**
   1. Block#: 6
   2. Block name: Tab switcher
   3. Selector: `.detail-tabs button[role="tab"]` (L54-82)
   4. Method/endpoint: switching to `activity` triggers blocks 14 + 15; switching to `order-status` triggers block 16.
   5. Payload: none (client-side state)
   6. Response: n/a

7. **Informasi Peluang — Nilai**
   1. Block#: 7
   2. Block name: Nilai Peluang
   3. Selector: `.opportunity-field--value strong` (L105-108)
   4. Method/endpoint: `GET /api/project/fetchprojectbyid`
   5. Response: `data.detail.amount_value` (formatted with `data.detail.currency` fallback `IDR`, L555)

8. **Informasi Peluang — Perkiraan PO**
   1. Block#: 8
   2. Block name: Expected close date
   3. Selector: `.opportunity-field` (second cell, L110-113)
   4. Response: `data.detail.expected_close_date`

9. **Informasi Peluang — Pemilik + jabatan + level**
   1. Block#: 9
   2. Block name: Owner + alias/level
   3. Selector: `.opportunity-field` + nested `small` (L114-118)
   4. Response:
      - `data.detail.owner_name` → strong
      - `data.detail.owner_jabatan`, `data.detail.owner_alias`, `data.detail.owner_jabatan_level` → `ownerPosition` (L556-568)

10. **Informasi Peluang — Kompetitor / Sumber dana / Catatan / Lost reasons**
    1. Block#: 10
    2. Block name: Metadata tambahan
    3. Selector: `.opportunity-field` (L122-138)
    4. Response:
       - `data.detail.competitor_name`
       - `data.detail.sumberdana_name`
       - `data.detail.notes`
       - `data.detail.lost_reasons` (array or JSON string → `formatLostReasons`, L727-737)

11. **Informasi Faskes (card)**
    1. Block#: 11
    2. Block name: Nama & alamat faskes
    3. Selector: `.faskes-summary dl > div dd` (L160-164)
    4. Response: `data.detail.company_name`, `data.detail.address`

12. **Kontak Terkait (grid)**
    1. Block#: 12
    2. Block name: Kontak PIC terkait peluang
    3. Selector: `.contact-grid .contact-card` (one per contact, L176-212); counter `.item-count` (L173)
    4. Response (per ProjectDetailsV2 L601-656): `data.detail.contacts[]` OR `project_contacts` / `deal_contacts` / `contact_list` / `contact_names` / `contacts_name`. Per element:
       - `.name` / `contact_name` / `full_name` / `label` (or `first_name` + `last_name`) → `contact-card-copy strong`
       - `.job_title` / `position` / `jabatan` → sub-line
       - `.contact_phone` / `phone` / `telephone_1` / `mobile` → `tel:` link (only when `is_own_contact !== false`)
       - `.email` / `email_address` / `contact_email` → `mailto:` link
       - `.is_own_contact === false` → masked flag; shows `.contact-owner-note` with `owner_name` / `created_by_name`
       - `.gender` / `jenis_kelamin` → avatar color
    5. Fallback `data.detail.contact_name` used when the array is empty

13. **Daftar Barang (`barang_json`)**
    1. Block#: 13
    2. Block name: Table/mobile cards daftar produk per baris
    3. Selector:
       - Desktop: `.products-table tbody tr` (L254-263)
       - Mobile: `.mobile-products .product-card` (L272-283)
       - Counter: `.products-card .item-count` (L236)
       - Footer total: `.products-table tfoot td.numeric-cell` (L265-267)
       - Warning: `.total-warning` when table total ≠ `amount_value` (L292-295)
    4. Method/endpoint: `GET /api/project/fetchprojectbyid`
    5. Response (ProjectDetailsV2 L669-689): `data.detail.barangs[]`, each row:
       - `.idbarang` → `<td>` kode (code pill)
       - `.nama_barang` → `<td class="product-name">`
       - `.satuan` / `.unit` → `<td>` satuan
       - `.qty` / `.quantity` → `<td class="numeric-cell">` Qty (formatted id-ID)
       - `.unit_price` / `.harga_satuan` / `.harga` → `<td>` Harga Satuan
       - `.subtotal` (if present) OR `qty * unit_price` → subtotal cell
       - `.urut` → sort order (ascending)
    6. Total row: client sum of `subtotal` (`barangTotal` L688). Mismatch warning uses `data.detail.amount_value`.

14. **Tugas Terkait (tasks list)**
    1. Block#: 14
    2. Block name: Daftar task yang ter-assoc dengan peluang
    3. Selector: `.task-list .task-item` + counter `.tasks-card .item-count` (L299-331)
    4. Method/endpoint: `GET /api/project/fetchprojectbyid` (same call; store reads `data.taskassoc` → `selectedTasks`, L571-578)
    5. Response (per row, ProjectDetailsV2 L739-753 + store L572-578):
       - `.task_name` / `.title` / `.name` / `.activity` → strong
       - `.description` / `.notes` / `.activity_description` → paragraph
       - `.status_name` / `.status` → `.task-meta span`
       - `.due_date` → "Jatuh tempo"
       - `.assigned_to_name` / `.owner_name` / `.pic_name` / `.assignee_name` → "PIC"

15. **History footer card**
    1. Block#: 15
    2. Block name: Dibuat / Diperbarui
    3. Selector: `.history-card > div` (L336-347)
    4. Response:
       - `data.detail.created_at`, `data.detail.created_by_name`
       - `data.detail.updated_at`, `data.detail.updated_by_name`

16. **Activity Timeline (tab "Aktivitas")**
    1. Block#: 16
    2. Block name: Timeline activity_logs
    3. Selector: `.timeline-card` (template L351-361); items rendered by `ActivityTimeline.vue` with `entity="m_projects"` and `entity-id=detailId`
    4. Method/endpoint: `GET /api/activity-logs?entity_name=m_projects&entity_id={id}&limit=100` (activityLogService L59-70, called from `fetchUnifiedTimeline` L306-319)
    5. Request params: `entity_name=m_projects`, `entity_id`, `limit`
    6. Response: `data.data[]` (ActivityLogRow); per row → TimelineItem (`title`, `authorName`, `createdAt`, `source` via `frmdvc`, icon via `action` i/u/d/r)

17. **Comments list (tab "Aktivitas")**
    1. Block#: 17
    2. Block name: Thread komentar peluang
    3. Selector: `.comments-card .comment-list .comment-item` (L368-385)
    4. Method/endpoint: `GET /api/history?noteable_type=project&noteable_id={id}` (commentService L54-64)
    5. Request params: `noteable_type=project`, `noteable_id`
    6. Response per row (`normalizeComment`, L119-141):
       - `.id` → bubble key
       - `.notes` (fallback `.body`) → `.comment-bubble` text
       - `.sender_name` → author `strong`
       - `.created_at` → `<time>` + `commentClock` display
       - author id resolved from `created_by | createdby | sender_id | senderid | user_id | userid | inputby | insertedby` → drives "Anda" vs other
       - `.attachment[]` / `.attachments[]` → `attachments` (not rendered in V2 template)

18. **Comment form (submit)**
    1. Block#: 18
    2. Block name: Input + tombol Kirim komentar
    3. Selector: `form.comment-form` (L387-392)
    4. Method/endpoint: `POST /api/history/inputnote` multipart (service L80-97)
    5. Payload: FormData `choice=I`, `noteable_type=project`, `noteable_id={id}`, `body=<input>`, `visibility=0`, optional `photos[]`, `documents[]`, `existing_attachments`
    6. Response: ignored; followed by refetch of block 17

19. **Comment delete**
    1. Block#: 19
    2. Block name: Tombol trash pada bubble sendiri
    3. Selector: `button.comment-delete` (L373)
    4. Method/endpoint: `POST /api/history/inputnote` with `choice=D` (service L104-117)
    5. Payload: FormData `choice=D`, `idnote={comment.id}`, `noteable_type=project`, `noteable_id={id}`, `body=""`, `visibility=0`
    6. Response: refetch block 17

20. **OrderStatusPanel — status summary header**
    1. Block#: 20
    2. Block name: Status pesanan saat ini
    3. Selector: `.order-status-panel .status-summary` (OrderStatusPanel L3-16)
    4. Method/endpoint: `GET /api/project/ordertracking/{projectId}` (projectOrderService L41-53)
    5. Response (shape: `{ data?, milestones?, total_steps?, completed_steps?, is_complete? }`):
       - `milestones` (or `data[]`) → list of OrderMilestone
       - `completed_steps` (or counted from `is_completed`) → `.progress-count`
       - `is_complete` → `.status-badge` "Selesai" / "Dalam proses"

21. **OrderStatusPanel — Milestone step list (tahap 1..N)**
    1. Block#: 21 (one logical block; renders ALL milestones returned)
    2. Block name: 11 Milestone tracker rows
    3. Selector: `.order-steps .order-step` (OrderStatusPanel L28-73); each row carries `is-complete | is-current | is-pending`
    4. Method/endpoint: same `GET /api/project/ordertracking/{id}`
    5. Response (per element, `OrderMilestone` interface L4-23):
       - `.urut` → ordinal / sort
       - `.milestone_id` → step key
       - `.nama` → `<strong>` title
       - `.keterangan` / `.catatan` → `<p>` description
       - `.department` → `.step-modal__dept` (in modal)
       - `.is_completed` / `.status` ('done' | 'process' | 'pending') → step state class
       - `.started_at` / `.started_time` / `.started_date` → "Mulai: …"
       - `.completed_at` / `.completed_time` / `.completed_date` → "Selesai: …"
       - `.no_referensi_erp` → "Ref ERP: …"
    6. "Detail" button opens modal — purely reads already-fetched milestones + local IndexedDB documents, no extra XHR.

22. **OrderStatusPanel — Detail Pesanan card (ringkasan)**
    1. Block#: 22
    2. Block name: Nomor pesanan + customer + nilai + tanggal submit
    3. Selector: `.order-detail-card .order-details dl > div` (OrderStatusPanel L78-104)
    4. Method/endpoint: reads `salesOrder` prop (from IndexedDB `StoredProjectDocument`, not API); also reads `project.companyName` from block 1's detail fetch.
    5. Response mapping: `salesOrder.metadata.documentNumber`, `salesOrder.metadata.customer || project.companyName`, `salesOrder.metadata.totalValue`, `salesOrder.createdAt`.

### Capture plan (Playwright)

- Navigate to `/crmAdmin/Projects/details?id={knownWonId}`.
- Expect `GET /api/project/fetchprojectbyid?id={id}` to return before DOM settles.
- Wait for `.opportunity-header-card h1` text to be non-empty; snapshot network.
- Scroll to `.products-card` to ensure barangs row rendered.
- Click the "Aktivitas" tab button (`.detail-tabs button[role="tab"]:nth-child(2)`) → expect `GET /api/activity-logs?entity_name=m_projects&entity_id={id}&limit=100` and `GET /api/history?noteable_type=project&noteable_id={id}`.
- If `.detail-tabs.has-order-status` class present (Won peluang with sales-order doc already in IndexedDB), click 3rd tab → expect `GET /api/project/ordertracking/{id}`.
- To capture comment create/delete: on Aktivitas tab, type into `form.comment-form input` then submit → `POST /api/history/inputnote` (multipart choice=I). Hover own bubble, click `.comment-delete` → `POST /api/history/inputnote` (multipart choice=D).

---

## /crmAdmin/Projects/details-v2?id={id}

Same component (`ProjectDetailsV2.vue`); identical block list and XHRs as above. Only route path differs.

---

## /project/project_create — Tambah Peluang (ProjectCreate.vue, modalMode=false)

Page wrapper: `src/pages/project/ProjectCreate.vue`; real form: `src/module/project/projectCreate/ProjectCreate.vue`.

Boot sequence (on mount, lines L1030-1036):
1. `projectStore.fetchFaskes()` → `GET /api/project/faskes` (store L760-786).
2. `projectStore.fetchProjectLookups()` → calls in sequence:
   - `GET /api/project/leader` (store L676-682)
   - `GET /api/project/ownercandidates` (store L690-753)
   - `GET /api/project/competitor` (store L838-847)
   - `GET /api/project/sumberdana` (store L849-858)
3. `projectStore.fetchProjectCatalog()` → `GET /api/project/devisi`, then `GET /api/project/barang` (store L864-935).
4. (Edit mode only) `projectStore.fetchProjectById(editingId)` → `GET /api/project/fetchprojectbyid?id={id}`.
5. When user picks a faskes → `projectStore.fetchContactsByFaskes(companyId)` → `GET /api/project/contactsbyfaskes?company_id={id}` (store L792-818).

### Blocks

1. **Dropdown Faskes (searchable)**
   1. Block#: 1
   2. Block name: Pilih faskes (company)
   3. Selector: `SelectInput` bound to `form.company` (lookups.faskes mapped at L549)
   4. Method/endpoint: `GET /api/project/faskes` (also accepts `?search=` param when used; here called with none at mount)
   5. Payload: optional `search`
   6. Response: `response.data.faskes[]` OR `response.data.list[]` OR root array. Mapping (store L772-782):
      - `value` / `id` → option value
      - `label` / `company_name` / `name` → option label
      - `address`, `hospital_type`, `industry`, `kd_kelurahan` → extra fields (prefill on select)

2. **Dropdown Kontak PIC (cascaded by faskes)**
   1. Block#: 2
   2. Block name: Multi-select contacts by faskes
   3. Selector: `SelectInput` populated from `projectStore.lookups.contactsByFaskes` (L596)
   4. Method/endpoint: `GET /api/project/contactsbyfaskes?company_id={id}`
   5. Payload: `company_id`
   6. Response: `response.data.contacts[]` / `.list[]` / root array → `{ value: id, label: label|full_name|name }`

3. **Dropdown Divisi**
   1. Block#: 3
   2. Block name: Divisi produk
   3. Selector: `SelectInput :options="projectStore.lookups.divisi"` (template L125)
   4. Method/endpoint: `GET /api/project/devisi`
   5. Response: `data.devisi[]` → `{ value: KodeDevisi, label: NamaAlias|NamaDevisi, code: KodeDevisi }` (store L874-883)

4. **Repeater Barang (per baris: produk/qty/harga)**
   1. Block#: 4
   2. Block name: Line item produk
   3. Selector: `productLines` repeater (filtered to `projectStore.lookups.barang` by divisiCode L630)
   4. Method/endpoint: `GET /api/project/barang`
   5. Response: `data.barang[]` filtered by `NonAktif != '1'`; per option (store L896-926):
      - `KodeBrg` / `KodeBarang` / `Kode` / `id` → `code`
      - `NamaBrg` / `NamaBarang` / `Nama` / `name` / `label` → `label`
      - `KodeDevisi` / `kode_devisi` / `kd_devisi` → `divisiCode` (filter)
      - `HrgJual_1` / `HrgJual1` / `Harga` / `HargaSatuan` / `price` → `price`

5. **Dropdown Owner (Penanggung Jawab)**
   1. Block#: 5
   2. Block name: Owner peluang (candidates on create / leaders on edit)
   3. Selector: `SelectInput` bound to `ownerCandidates` or `owner` (L619-626)
   4. Methods/endpoints:
      - Create: `GET /api/project/ownercandidates` (preferred)
      - Edit / fallback: `GET /api/project/leader`
   5. Response:
      - ownercandidates: `data.candidates[]` → `{ value, label, jabatan_alias, nama_jabatan, jabatan_level }` (store L691-752); sorted by level asc then label.
      - leader: `data.leaders[]` → `{ value, label }`

6. **Dropdown Kompetitor**
   1. Block#: 6
   2. Block name: Kompetitor
   3. Selector: `SelectInput :options="projectStore.lookups.competitor"` (L219)
   4. Method/endpoint: `GET /api/project/competitor`
   5. Response: `data.competitors[]` → `{ value, label }`

7. **Dropdown Sumber Dana**
   1. Block#: 7
   2. Block name: Sumber pendanaan
   3. Selector: `SelectInput :options="projectStore.lookups.sumberdana"` (L232)
   4. Method/endpoint: `GET /api/project/sumberdana`
   5. Response: `data.sumberdana[]` → `{ value, label }`

8. **Dropdown Stage (pipeline) + Alasan tidak berhasil**
   1. Block#: 8
   2. Block name: Stage picker + lost reasons when stage closed_lost/cancel
   3. Selector: local select bound to `PIPELINE_STAGES` constant (static L112-120); `lostReasons` from `@/core/data/projectDeal` (static)
   4. Method/endpoint: none (constants in FE)
   5. Response: n/a

9. **Submit "Simpan Peluang"**
   1. Block#: 9
   2. Block name: Submit tombol (buat/update)
   3. Selector: `button.btn.btn-primary[type="submit"]` (L337)
   4. Method/endpoint:
      - Create: `POST /api/project/input` body `{ choice: 'i', deal_name, pipeline_id, source_id: null, …ProjectPayload }` (store L586-622)
      - After create: `GET /api/project/fetchprojectbyid?id={newId}` + `GET /api/project` (summary refresh)
      - Edit: `POST /api/project/input` with `{ choice: 'u', id, deal_name, pipeline_id, source_id: null, …Partial<ProjectPayload> }` (store L625-657) + refetch by id
   5. Payload keys (ProjectCreate L1196-1240):
      `projects_name, company_id, contact_id, contact_ids[], owner_id, owner_name, stage_id, currency='IDR', amount_value, expected_close_date, priority, competitor_id, sumberdana_id, probability, aktif=1, idold=null, created_by | updated_by, division_code, product_names[], product_details[{product_code, product_name, quantity, unit_price, subtotal}], quantity, unit_price, lost_reasons[], notes, address, kd_kelurahan, timeline[{date, activity}]`
   6. Response: `data.deal` / `data.deals` / `data.project` / `data.projects` / `data.result` (first match) → used to resolve new id. Then full normalization via block 1's detail call.

### Capture plan
- Navigate to `/project/project_create`.
- Expect 6 XHRs on mount: `GET /api/project/faskes`, `GET /api/project/leader`, `GET /api/project/ownercandidates`, `GET /api/project/competitor`, `GET /api/project/sumberdana`, `GET /api/project/devisi`, `GET /api/project/barang`.
- Open Faskes dropdown and select the first option → expect `GET /api/project/contactsbyfaskes?company_id={id}`.
- Fill mandatory fields, add one product line, click submit → expect `POST /api/project/input` with `choice=i` then `GET /api/project/fetchprojectbyid?id={newId}` then `GET /api/project`.

---

## /crmAdmin/Projects/edit?id={id} — Edit Peluang

Same component as Create (`ProjectCreate.vue`), driven by `?id=`. On top of the Create bootstraps, it additionally calls `GET /api/project/fetchprojectbyid?id={id}` at mount (L1036), then `projectStore.fetchContactsByFaskes(project.companyId)` once the faskes is resolved (L887).

Submit uses `choice=u` (store L625-657). All other blocks identical to Create. Owner dropdown sources from `projectStore.lookups.owner` (leaders) in edit mode (ProjectCreate L624).

### Capture plan
- Navigate to `/crmAdmin/Projects/edit?id={existingId}`.
- Expect the 7 catalog/lookup XHRs plus `GET /api/project/fetchprojectbyid?id={id}` and `GET /api/project/contactsbyfaskes?company_id={companyId}`.
- Change amount_value and click submit → expect `POST /api/project/input` with `{choice:'u', id, …}`.

---

## Source file index (absolute paths)

- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/router/index.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/router/routes.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/pages/project/ProjectList.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/pages/project/ProjectDetailsV2.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/pages/project/ProjectDetails.vue` (legacy, unused at runtime)
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/pages/project/ProjectCreate.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/module/project/projectCreate/ProjectCreate.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/module/project/projectList/ProjectDetails.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/module/project/projectDetails/WonProjectDocuments.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/module/project/projectDetails/OrderStatusPanel.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/module/project/projectDetails/OrderTrackingModal.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/store/project.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/services/projectOrderService.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/services/projectDocumentStorage.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/services/commentService.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/services/activityLogService.ts`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/components/shared/ActivityTimeline.vue`
- `d:/KerjaPraktek/Kerja/Projek CRM MHJ/MHJ_CRMNew/MHJ_CRM_MAIN/src/api/index.ts`
