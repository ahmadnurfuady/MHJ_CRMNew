import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { computed } from 'vue'
import Swal from 'sweetalert2'
import { showSaveSuccess } from '@/utils/feedback'
import { api } from '@/api'
import {
  extractItem,
  extractList,
  isRecord,
  normalizeOptions,
  pick,
  pickNumber,
  pickString,
  type Dict,
} from '@/api/response'
import { runApiAction } from '@/store/apiAction'
import { useAuthStore } from '@/store/auth'
import { useProjectStore } from '@/store/project'
import type { ListParams, Pagination } from '@/types/api'
import type { Select } from '@/types/common'
import type { Projects } from '@/types/project'
import type {
  TaskPayload,
  TaskUpdatePayload,
  Task,
  TaskContact,
  TaskData,
  TaskDetails,
} from '@/types/tasks'
import { canTask } from '@/module/task/taskPermission'

const projectStageStorageKey = 'mhj-crm-project-stages'
const CREATED_BY_ME = 'CreatedByMe'

/** Opsi faskes untuk dropdown form task (GET /api/tasks/faskes). */
export interface TaskFaskesOption {
  value: number
  label: string
  address: string
}

/** Opsi kontak untuk dropdown form task (GET /api/tasks/contacts). */
export interface TaskContactOption {
  value: number
  label: string
  phone: string
}

/** Opsi produk untuk dropdown form task (GET /api/tasks/produk). */
export interface TaskProdukOption {
  value: string
  label: string
  /** KodeDevisi pemilik barang; dipakai memfilter produk per divisi. */
  divisiCode: string
}

/** Opsi peluang + relasinya untuk form task (GET /api/tasks/project). */
export interface TaskPeluangOption {
  value: number
  label: string
  companyId: number | null
  companyName: string
  contactId: number | null
  contactName: string
  divisionCode: string
  divisionName: string
  productNames: string
  /** CSV KodeBrg dari project_barang; dipakai mencocokkan produk by value. */
  productCodes: string
  stageName: string
}

/**
 * Opsi dropdown filter list tugas (GET /api/tasks/filters).
 *
 * Divisi memakai `value=KodeDevisi` dan `label=NamaDevisi`; filter dilakukan
 * dengan mencocokkan label terhadap `task.divisions` karena SP tugas hanya
 * menyimpan nama divisi (CSV), bukan kodenya. Faskes membawa `kodeCabang`
 * agar FE bisa memfilter tugas per cabang lewat id faskesnya tanpa panggilan
 * tambahan ke master companies.
 */
export interface TaskFilterOption<V = string | number> {
  value: V
  label: string
  kodeCabang?: string
  hospitalCount?: number | null
  /** Divisi: nama-nama yang dicocokkan ke task.divisions (NamaDevisi & NamaAlias). */
  matchNames?: string[]
}

export interface TaskFilterLookups {
  divisi: TaskFilterOption<string>[]
  faskes: TaskFilterOption<number>[]
  cabang: TaskFilterOption<string>[]
  owner: TaskFilterOption<number>[]
}

/**
 * Slug stage (dipakai form task) ke stage_id di tabel m_projects.
 * Harus sinkron dengan stageOptions di ProjectCreate.vue.
 */
const STAGE_SLUG_TO_ID: Record<string, number> = {
  qualified: 1,
  presentation_demo: 2,
  quotation: 3,
  negotiation: 4,
  closed_won: 5,
  closed_lost: 6,
  closed_cancel: 7,
}

/** Probability default per stage, mengikuti ProjectCreate.vue. */
const STAGE_PROBABILITY: Record<number, number> = {
  1: 10,
  2: 30,
  3: 60,
  4: 80,
  5: 100,
  6: 0,
  7: 0,
}

function normalizeText(value: unknown, fallback = ''): string {
  if (value == null) return fallback
  const text = String(value).trim()
  return !text || text === '-' ? fallback : text
}

function pickText(raw: Dict, ...keys: string[]): string {
  for (const key of keys) {
    const text = normalizeText(raw[key])
    if (text) return text
  }
  return ''
}

/**
 * Mengambil task dengan urutan sumber canonical tanpa menggabungkan collection.
 * Urutan ini mencegah record yang sama dari `tasks`, `data`, dan `list` tampil ganda.
 */
export function extractTasks(payload: unknown): ReturnType<typeof extractList> {
  if (Array.isArray(payload)) return { items: payload }
  if (!isRecord(payload)) return { items: [] }

  const tasks = payload.tasks
  if (Array.isArray(tasks) || (isRecord(tasks) && Array.isArray(tasks.data))) {
    return extractList(payload, ['tasks'])
  }
  if (Array.isArray(payload.data)) return extractList(payload)
  if (Array.isArray(payload.list)) return extractList(payload, ['list'])
  if (isRecord(payload.data)) return extractTasks(payload.data)

  return { items: [] }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean)
  if (typeof value !== 'string' || !value.trim()) return []

  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean)
    }
  } catch {
    // Kolom varchar lama menyimpan daftar dengan pemisah koma.
  }

  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

function ownContactFlag(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  return ['true', '1'].includes(String(value).trim().toLowerCase())
}

function taskContacts(value: unknown): TaskContact[] {
  if (Array.isArray(value)) return value.flatMap(taskContacts)

  if (isRecord(value)) {
    const name = pickText(value, 'contact_name', 'contact_person', 'full_name', 'name', 'label')
    if (!name) return Object.values(value).flatMap(taskContacts)
    return [{
      name,
      phone: pickString(value, 'contact_phone', 'phone', 'telephone_1', 'mobile'),
      isOwnContact: ownContactFlag(value.is_own_contact),
      ownerName: pickText(value, 'owner_name', 'created_by_name'),
    }]
  }

  if (typeof value !== 'string') return []
  const normalized = normalizeText(value)
  if (!normalized) return []

  try {
    const parsed: unknown = JSON.parse(normalized)
    if (Array.isArray(parsed) || isRecord(parsed)) return taskContacts(parsed)
  } catch {
    // Nama kontak teks biasa diproses di bawah.
  }

  return normalized
    .split(/[,;|]/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name, phone: '', isOwnContact: true, ownerName: '' }))
}

function pickTaskContacts(raw: Dict): TaskContact[] {
  const sourceKey = [
    'contacts',
    'project_contacts',
    'deal_contacts',
    'contact_list',
    'contact_names',
  ].find((key) => raw[key] !== undefined && raw[key] !== null && raw[key] !== '')
  const contacts = sourceKey ? taskContacts(raw[sourceKey]) : []
  const phones = pickString(raw, 'contactPhone', 'contact_phone', 'telephone_1', 'phone')
    .split(/[,;|]\s*|\s+/)
    .map((phone) => phone.trim())

  if (!contacts.length) {
    const names = taskContacts(pick(raw, 'contact_person', 'contact_name', 'contact'))
    const isOwnContact = ownContactFlag(raw.is_own_contact)
    const ownerName = pickText(raw, 'contact_owner_name', 'contact_created_by_name')
    names.forEach((contact, index) => {
      contact.phone = phones[index] || (names.length === 1 ? phones[0] || '' : '')
      contact.isOwnContact = isOwnContact
      contact.ownerName = ownerName
    })
    contacts.push(...names)
  } else {
    contacts.forEach((contact, index) => {
      if (!contact.phone) contact.phone = phones[index] || ''
    })
  }

  return contacts.filter((contact, index, items) => items.findIndex((candidate) =>
    candidate.name.toLocaleLowerCase('id-ID') === contact.name.toLocaleLowerCase('id-ID')
    && candidate.phone === contact.phone
  ) === index)
}

function nullableText(value: string): string | null {
  const normalized = value.trim()
  return normalized || null
}

/**
 * Ambil nama file dari path/URL. Jika `photo_path` sudah berupa URL penuh
 * (mis. hasil upload TOS), kembalikan segment terakhir supaya UI tidak
 * menampilkan URL panjang sebagai "nama file".
 */
function deriveFileName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    const segments = url.pathname.split('/').filter(Boolean)
    const last = segments[segments.length - 1] ?? ''
    return decodeURIComponent(last) || trimmed
  } catch {
    return trimmed
  }
}

/**
 * Hanya kembalikan value sebagai URL gambar jika benar-benar URL absolut
 * (http/https). Data lama hanya menyimpan nama file (mis. `live-photo-xxx.jpg`)
 * tanpa pernah mengupload file-nya; mengembalikan string seperti itu ke
 * `<img :src>` cuma menghasilkan broken image. Dengan filter ini FE jatuh
 * ke placeholder "Live photo belum tersedia".
 */
function toAbsoluteImageUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : ''
}

/** Mengubah input datetime-local menjadi format yang diterima SQL Server datetime. */
function toSqlDateTime(value: string): string | null {
  const normalized = value.trim()
  if (!normalized) return null
  const sqlDateTime = normalized.replace('T', ' ')
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(sqlDateTime)
    ? `${sqlDateTime}:00`
    : sqlDateTime
}

function buildTaskRequestData(
  payload: TaskPayload,
  userId: number,
  choice: 'i' | 'u',
  taskId?: number,
) {
  const gpsCoordinates =
    payload.latitude && payload.longitude ? `${payload.latitude},${payload.longitude}` : null
  const requestFields: Record<string, string | number | null> = {
    choice,
    id: taskId ?? null,
    task_id: taskId ?? null,
    task_name: payload.title,
    project_id: payload.projectId,
    description: nullableText(payload.notes),
    assigned_id: payload.assignedId ?? userId,
    due_date: toSqlDateTime(payload.scheduledAt),
    priority: null,
    progress: null,
    status_id: null,
    created_by: userId,
    has_project: payload.projectId ? 1 : 0,
    project_name: nullableText(payload.projectName),
    hospital_name: nullableText(payload.hospital),
    contact_person: nullableText(payload.contact),
    contact_phone: nullableText(payload.contactPhone),
    division: nullableText(payload.divisions.join(', ')),
    unrelated_product: payload.unrelatedProduct ? 1 : 0,
    product: payload.unrelatedProduct
      ? 'Tidak terkait produk'
      : nullableText(payload.products.join(', ')),
    // Detail produk (kode+nama) untuk tabel anak task_barangs. Saat "tidak terkait
    // produk" kirim array kosong supaya BE menghapus baris produk lama task ini.
    product_items: JSON.stringify(
      payload.unrelatedProduct ? [] : (payload.productItems ?? []),
    ),
    pipeline_stage_from: nullableText(payload.stageFrom),
    pipeline_stage: nullableText(payload.stageTo),
    category: nullableText(payload.category),
    type: payload.taskType,
    serial_number: nullableText(payload.serialNumber),
    assigned_name: nullableText(payload.owner),
    photo_path: nullableText(payload.photoName),
    has_live_photo: payload.photo || payload.photoName ? 1 : 0,
    gps_coordinates: gpsCoordinates,
    location_accuracy: payload.locationAccuracy || null,
    location_address: nullableText(payload.locationAddress),
    comments: null,
  }
  const requestData = new FormData()
  Object.entries(requestFields).forEach(([key, value]) => {
    requestData.append(key, value === null ? '' : String(value))
  })
  if (payload.photo) {
    requestData.append('photo', payload.photo, payload.photoName || payload.photo.name)
  }
  return requestData
}

/**
 * Mengubah satu baris tabel `tasks` menjadi TaskDetails.
 * Kolom DB: task_name, description, project_id, due_date, created_at, created_by.
 * Field form (title, scheduledAt, notes) tetap dibaca sebagai cadangan untuk data lokal.
 */
export function normalizeTask(raw: Dict): TaskDetails {
  const rawProjectId = pick(raw, 'project_id', 'projectId')
  const projectId = rawProjectId === undefined ? null : Number(rawProjectId)
  const hospitalId = pickNumber(raw, 'company_id', 'hospital_id', 'companyId', 'hospitalId')
  const contactId = pickNumber(raw, 'contact_id', 'contactId')
  const rawTitle = pickText(raw, 'task_name', 'title', 'judul')
  const explicitProjectName = pickText(raw, 'projects_name', 'project_name', 'projectName')
  // Judul & nama peluang ditampilkan apa adanya dari kolom response.
  const title = rawTitle || 'Tugas tanpa judul'
  const projectName = explicitProjectName
  const hospital = pickText(
    raw,
    'hospital_name',
    'company_name',
    'hospital',
    'rumahSakit',
    'rumah_sakit'
  )
  const gpsCoordinates = pickString(raw, 'gps_coordinates').split(',')
  const gpsLatitude = Number(gpsCoordinates[0])
  const gpsLongitude = Number(gpsCoordinates[1])
  const rawTaskType = pickText(raw, 'type', 'task_type').toLowerCase()
  const isAppSpecialist = /app(?:lication)?[-_\s]?specialist/.test(rawTaskType)
  const contacts = pickTaskContacts(raw)

  return {
    id: pickNumber(raw, 'id', 'ID') || Date.now(),
    title,
    subtitle: pickString(raw, 'subtitle') || projectName || hospital,
    description: pickText(raw, 'description', 'notes', 'keterangan'),
    kind: isAppSpecialist ? 'app-specialist' : 'sales',
    category: pickText(raw, 'category', 'kategori'),
    status: pickText(raw, 'status', 'status_name') || 'Unknown',
    type: pickText(raw, 'type') || 'Unknown',
    priority: pickText(raw, 'priority') || 'Normal',
    progress: pickNumber(raw, 'progress'),
    assignedId: pickNumber(raw, 'assigned_id', 'assignedId') || null,
    owner: pickText(
      raw,
      'owner_name',
      'assigned_name',
      'created_by_name',
      'leader_name',
      'owner',
      'assigned_id',
      'created_by'
    ),
    projectId,
    projectName,
    hospitalId: hospitalId || undefined,
    hospital,
    contactId: contactId || undefined,
    contact: pickText(raw, 'contact_person', 'contact_name', 'contact'),
    contacts,
    scheduledAt: pickText(raw, 'waktu_kunjungan', 'scheduled_at', 'scheduledAt', 'due_date'),
    dueDate: pickText(raw, 'due_date', 'dueDate'),
    divisions: toStringArray(pick(raw, 'divisions', 'division')),
    products: toStringArray(pick(raw, 'products', 'product')),
    unrelatedProduct: Boolean(pick(raw, 'unrelatedProduct', 'unrelated_product')),
    stageFrom: pickString(raw, 'stageFrom', 'stage_from'),
    stageTo: pickString(raw, 'pipeline_stage', 'stageTo', 'stage_to'),
    photoName:
      pickString(raw, 'photoName', 'photo_name') ||
      deriveFileName(pickString(raw, 'photo_path')),
    photoUrl: toAbsoluteImageUrl(
      pickString(
        raw,
        'photoUrl',
        'photo_url',
        'photo_path',
        'live_photo_url',
        'live_photo',
      ),
    ),
    latitude: pickNumber(raw, 'latitude') || (Number.isFinite(gpsLatitude) ? gpsLatitude : 0),
    longitude:
      pickNumber(raw, 'longitude') || (Number.isFinite(gpsLongitude) ? gpsLongitude : 0),
    locationAccuracy: pickNumber(raw, 'locationAccuracy', 'location_accuracy'),
    locationAddress: pickString(raw, 'locationAddress', 'location_address', 'address_location'),
    contactPhone: pickString(raw, 'contactPhone', 'contact_phone', 'telephone_1', 'phone'),
    serialNumber: pickString(raw, 'serialNumber', 'serial_number', 'no_serial', 'nomor_seri'),
    createdAt: pickString(raw, 'createdAt', 'created_at'),
  }
}

export const useTask = defineStore('task', () => {
  const authStore = useAuthStore()
  const projectStore = useProjectStore()

  // Daftar tabel selalu dimulai kosong dan hanya diisi oleh response API/database.
  const salesTasks = ref<TaskDetails[]>([])
  const databaseTaskGroup: Task = {
    id: 1,
    title: 'Semua Tugas',
    value: CREATED_BY_ME,
    type: 'views',
    data: [],
  }

  const taskData = reactive<TaskData>({
    task: [databaseTaskGroup],
    activeTask: databaseTaskGroup,
    formSubmitted: false,
    title: '',
    description: '',
    subtitle: '',
    errors: [],
  })
  const projectStages = reactive<Record<number, string>>(
    readStorage<Record<number, string>>(projectStageStorageKey, {})
  )

  // State async untuk integrasi API task.
  const selectedItem = ref<TaskDetails | null>(null)
  const loading = ref(false)
  const submitting = ref(false)
  const error = ref<string | null>(null)
  const pagination = reactive<Pagination>({ page: 1, perPage: 10, total: 0, lastPage: 1 })
  const lookups = reactive<{
    status: Select[]
    priority: Select[]
    assignedTo: Select[]
    project: Select[]
    // Dropdown form task dari endpoint khusus task (bukan store global).
    faskes: TaskFaskesOption[]
    contact: TaskContactOption[]
    divisi: Select[]
    produk: TaskProdukOption[]
    peluang: TaskPeluangOption[]
    // Opsi dropdown filter halaman list tugas (GET /api/tasks/filters).
    filters: TaskFilterLookups
  }>({
    status: [],
    priority: [],
    assignedTo: [],
    project: [],
    faskes: [],
    contact: [],
    divisi: [],
    produk: [],
    peluang: [],
    filters: { divisi: [], faskes: [], cabang: [], owner: [] },
  })

  /** Normalisasi response GET /api/tasks/produk jadi opsi dropdown. */
  function mapProdukOptions(payload: unknown): TaskProdukOption[] {
    return extractList(payload, ['produk', 'list']).items
      .filter(isRecord)
      .map((raw) => ({
        value: pickString(raw, 'value', 'kode', 'id', 'KodeBrg'),
        label: pickString(raw, 'label', 'name', 'nama_barang', 'NamaBrg'),
        divisiCode: pickString(raw, 'divisi', 'kode_devisi', 'divisi_code', 'KodeDevisi'),
      }))
      .filter((option) => option.value && option.label)
  }

  /** Normalisasi response GET /api/tasks/project jadi opsi dropdown peluang. */
  function mapPeluangOptions(payload: unknown): TaskPeluangOption[] {
    return extractList(payload, ['projects', 'list']).items
      .filter(isRecord)
      .map((raw) => ({
        value: pickNumber(raw, 'value', 'id', 'project_id'),
        label: pickString(raw, 'label', 'project_name', 'projects_name'),
        companyId: pickNumber(raw, 'company_id') || null,
        companyName: pickString(raw, 'company_name', 'hospital_name'),
        contactId: pickNumber(raw, 'contact_id') || null,
        contactName: pickString(raw, 'contact_name'),
        divisionCode: pickString(raw, 'division_code'),
        divisionName: pickString(raw, 'division_name'),
        productNames: pickString(raw, 'product_names'),
        productCodes: pickString(raw, 'product_codes'),
        stageName: pickString(raw, 'stage_name'),
      }))
      .filter((option) => option.value > 0 && option.label)
  }

  /**
   * Status "sedang mencari" per dropdown remoteSearch. Dipakai prop `searching`
   * komponen Select supaya user tahu hasil masih dimuat dari server.
   */
  const lookupSearching = reactive({ peluang: false, produk: false, faskes: false })

  // Guard urutan: hanya respons permintaan TERAKHIR yang dipakai, supaya ketikan
  // cepat tidak tertimpa hasil request lama yang datang belakangan.
  let peluangSearchSeq = 0
  let produkSearchSeq = 0
  let faskesSearchSeq = 0

  /**
   * Cari peluang di server (GET /api/tasks/project?search=). Pencarian TIDAK
   * dilakukan di FE karena endpoint hanya mengembalikan TOP-N baris, jadi peluang
   * di luar halaman pertama tidak akan pernah ketemu kalau difilter lokal.
   * Hirarki tetap diberlakukan backend.
   */
  async function searchTaskPeluang(search?: string) {
    const term = (search ?? '').trim()
    const seq = ++peluangSearchSeq
    lookupSearching.peluang = true
    try {
      const response = await api.get('tasks/project', {
        params: { ...(term ? { search: term } : {}), limit: 100 },
      })
      if (seq !== peluangSearchSeq) return lookups.peluang
      lookups.peluang = mapPeluangOptions(response.data)
      return lookups.peluang
    } catch {
      return lookups.peluang
    } finally {
      if (seq === peluangSearchSeq) lookupSearching.peluang = false
    }
  }

  /**
   * Muat produk dari server sesuai divisi terpilih dan/atau kata kunci.
   * dbBarang terlalu besar untuk dimuat seluruhnya (endpoint dibatasi limit dan
   * diurutkan nama), jadi produk divisi tertentu bisa terpotong kalau difilter
   * di FE. `codes` memaksa kode barang tertentu (produk sebuah peluang) ikut
   * terambil walau di luar batas limit.
   */
  async function searchTaskProduk(
    params: { search?: string; divisiCodes?: string[]; codes?: string[] } = {}
  ) {
    const term = (params.search ?? '').trim()
    const divisiCodes = (params.divisiCodes ?? []).filter(Boolean)
    const codes = (params.codes ?? []).filter(Boolean)
    const seq = ++produkSearchSeq
    lookupSearching.produk = true
    try {
      const response = await api.get('tasks/produk', {
        params: {
          ...(term ? { search: term } : {}),
          ...(divisiCodes.length ? { divisi: divisiCodes.join(',') } : {}),
          ...(codes.length ? { codes: codes.join(',') } : {}),
          // Satu divisi bisa punya ratusan barang; jangan dipotong kecil supaya
          // pencocokan produk tersimpan tidak gagal.
          limit: 1000,
        },
      })
      if (seq !== produkSearchSeq) return lookups.produk
      lookups.produk = mapProdukOptions(response.data)
      return lookups.produk
    } catch {
      return lookups.produk
    } finally {
      if (seq === produkSearchSeq) lookupSearching.produk = false
    }
  }

  /** Normalisasi response GET /api/tasks/faskes jadi opsi dropdown. */
  function mapFaskesOptions(payload: unknown): TaskFaskesOption[] {
    return extractList(payload, ['faskes', 'list']).items
      .filter(isRecord)
      .map((raw) => ({
        value: pickNumber(raw, 'value', 'id', 'company_id'),
        label: pickString(raw, 'label', 'company_name', 'name'),
        address: pickString(raw, 'address'),
      }))
      .filter((option) => option.value > 0 && option.label)
  }

  /**
   * Cari faskes di server (GET /api/tasks/faskes?search=). Pencarian TIDAK
   * dilakukan di FE karena endpoint hanya mengembalikan TOP-N baris, jadi
   * faskes di luar halaman pertama tidak akan pernah ketemu kalau difilter
   * lokal. `ids` memaksa id tertentu (mis. faskes yang sedang terpilih pada
   * form edit) selalu ikut terambil walau di luar batas limit.
   */
  async function searchTaskFaskes(
    params: { search?: string; ids?: number[] } = {},
  ) {
    const term = (params.search ?? '').trim()
    const ids = (params.ids ?? []).filter((id) => Number.isFinite(id) && id > 0)
    const seq = ++faskesSearchSeq
    lookupSearching.faskes = true
    try {
      const response = await api.get('tasks/faskes', {
        params: {
          ...(term ? { search: term } : {}),
          ...(ids.length ? { ids: ids.join(',') } : {}),
        },
      })
      if (seq !== faskesSearchSeq) return lookups.faskes
      lookups.faskes = mapFaskesOptions(response.data)
      return lookups.faskes
    } catch {
      return lookups.faskes
    } finally {
      if (seq === faskesSearchSeq) lookupSearching.faskes = false
    }
  }

  /** Normalisasi response GET /api/tasks/contacts jadi opsi dropdown. */
  function mapContactOptions(payload: unknown): TaskContactOption[] {
    return extractList(payload, ['contacts', 'list']).items
      .filter(isRecord)
      .map((raw) => ({
        value: pickNumber(raw, 'value', 'id'),
        label: pickString(raw, 'label', 'name', 'full_name'),
        phone: pickString(raw, 'phone', 'telephone_1'),
      }))
      .filter((option) => option.value > 0 && option.label)
  }

  /**
   * Muat ulang dropdown kontak form tugas, difilter faskes bila diberikan.
   * Tetap hanya kontak milik sendiri (backend memfilter created_by = user login);
   * company_id hanya mempersempit ke kontak yang terhubung ke faskes itu,
   * baik via contacts.company_id maupun pivot contact_company.
   */
  function fetchTaskContacts(companyId?: number | null) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data kontak.',
      task: async () => {
        const params = companyId && companyId > 0 ? { company_id: companyId } : undefined
        const response = await api.get('tasks/contacts', { params })
        lookups.contact = mapContactOptions(response.data)
      },
    })
  }

  /**
   * Memuat seluruh dropdown form task dari endpoint masing-masing dalam satu
   * gelombang paralel: faskes, kontak, divisi, produk, dan peluang. Menggantikan
   * ketergantungan form ke projectStore/contactStore/hospitalStore.
   */
  function fetchTaskFormLookups() {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data pendukung form tugas.',
      task: async () => {
        // Produk TIDAK dimuat di sini: dbBarang terlalu besar untuk diambil semua
        // (endpoint dibatasi limit + urut nama, jadi produk divisi tertentu bisa
        // terpotong). Produk dimuat per divisi lewat searchTaskProduk().
        const [faskes, contact, divisi, peluang] = await Promise.all([
          api.get('tasks/faskes'),
          api.get('tasks/contacts'),
          api.get('tasks/divisi'),
          api.get('tasks/project', { params: { limit: 100 } }),
        ])

        lookups.faskes = mapFaskesOptions(faskes.data)

        lookups.contact = mapContactOptions(contact.data)

        // Sama dengan form peluang: entri "none" bukan divisi sungguhan.
        lookups.divisi = normalizeOptions(divisi.data, ['divisi', 'list']).filter(
          (option) => option.value && option.value !== '-' && String(option.label).toLowerCase() !== 'none'
        )
        lookups.peluang = mapPeluangOptions(peluang.data)
      },
    })
  }

  function createdByMeGroup() {
    return taskData.task.find((group) => group.value === CREATED_BY_ME)
  }

  /** Menyusun ulang daftar utama hanya dari task hasil API/database. */
  function rebuildCreatedByMe() {
    const group = createdByMeGroup()
    if (!group) return
    group.data = [...salesTasks.value]
  }

  function applyProjectRelation(task: TaskDetails, project?: Projects): TaskDetails {
    if (!project) return task

    return {
      ...task,
      projectName: task.projectName || project.projectName,
      subtitle: task.subtitle || project.projectName,
      hospitalId: task.hospitalId ?? project.companyId,
      hospital: task.hospital || project.companyName,
      contactId: task.contactId ?? project.contactId,
      contact: task.contact || project.contactName,
      contactPhone: task.contactPhone || project.contactPhone,
    }
  }

  /**
   * Response task lama hanya membawa `created_by`, sehingga hasil normalisasi owner
   * masih berupa ID. Cocokkan ID tersebut dengan master leader agar tabel dan detail
   * task menampilkan nama akun, bukan angka.
   */
  async function resolveTaskOwners(tasks: TaskDetails[]): Promise<TaskDetails[]> {
    const unresolvedOwnerIds = new Set(
      tasks
        .map((task) => task.owner?.trim() ?? '')
        .filter((owner) => /^\d+$/.test(owner)),
    )
    if (!unresolvedOwnerIds.size) return tasks

    const buildOwnerNames = () =>
      new Map(
        [...projectStore.lookups.owner, ...lookups.assignedTo]
          .filter((option) => option.value !== '' && option.label)
          .map((option) => [String(option.value), option.label]),
      )

    let ownerNames = buildOwnerNames()
    let hasMissingOwner = [...unresolvedOwnerIds].some((ownerId) => !ownerNames.has(ownerId))

    if (hasMissingOwner) {
      try {
        // Sumber utama nama akun/owner CRM: GET /api/project/leader.
        await projectStore.fetchProjectLeaders()
        ownerNames = buildOwnerNames()
        hasMissingOwner = [...unresolvedOwnerIds].some((ownerId) => !ownerNames.has(ownerId))
      } catch {
        // Lanjutkan ke endpoint task lama sebagai fallback.
      }
    }

    if (hasMissingOwner) {
      try {
        const response = await api.get('tasks/assignedto')
        lookups.assignedTo = normalizeOptions(response.data, ['assignedto', 'users'])
      } catch {
        // ID tetap ditampilkan bila master owner tidak dapat dimuat.
      }
    }

    ownerNames = buildOwnerNames()

    return tasks.map((task) => ({
      ...task,
      owner: ownerNames.get(task.owner?.trim() ?? '') || task.owner,
    }))
  }

  /**
   * Endpoint task hanya mengembalikan `project_id` pada sebagian response.
   * Ambil relasi Master Peluang lalu isi nama peluang untuk kebutuhan tabel/detail.
   */
  async function resolveTaskProjects(tasks: TaskDetails[]): Promise<TaskDetails[]> {
    const projectIds = [
      ...new Set(
        tasks
          .map((task) => task.projectId)
          .filter((id): id is number => Number.isFinite(id) && Number(id) > 0),
      ),
    ]
    if (!projectIds.length) return tasks

    const projectMap = new Map<number, Projects>(
      projectStore.items.map((project) => [project.id, project]),
    )
    let missingIds = projectIds.filter((id) => !projectMap.has(id))

    if (missingIds.length) {
      try {
        const projects = await projectStore.fetchProjects({ per_page: 100 })
        projects.forEach((project) => projectMap.set(project.id, project))
      } catch {
        // Daftar task tetap dapat ditampilkan meskipun endpoint peluang gagal.
      }
      missingIds = projectIds.filter((id) => !projectMap.has(id))
    }

    if (missingIds.length) {
      const projectResults = await Promise.allSettled(
        missingIds.map((id) => projectStore.fetchProjectById(id)),
      )
      projectResults.forEach((result) => {
        if (result.status === 'fulfilled' && result.value) {
          projectMap.set(result.value.id, result.value)
        }
      })
    }

    return tasks.map((task) =>
      applyProjectRelation(
        task,
        task.projectId ? projectMap.get(task.projectId) : undefined,
      ),
    )
  }

  rebuildCreatedByMe()

  const setActive = (value: Task) => {
    taskData.activeTask = value
  }

  const currentTask = computed(() =>
    taskData.task.find((Task) => Task.id === taskData.activeTask.id)
  )

  // Daftar project untuk form juga hanya memakai hasil API/database.
  const projectList = computed(() =>
    projectStore.items.map((project) => ({
      ...project,
      status: projectStages[project.id] ?? project.status,
    }))
  )

  /** GET /api/tasks. Mengganti sales task dengan data dari backend. */
  function fetchTasks(params: ListParams = {}) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data tugas.',
      task: async () => {
        // Tanpa per_page default: request pertama polos, ikut default backend.
        const requestParams: ListParams = { ...params }
        const response = await api.getbydata('tasks', requestParams)
        const firstPage = extractTasks(response.data)
        let rawItems = firstPage.items
        const meta = firstPage.meta

        // List dan Calendar berbagi state lengkap yang sama. Jika backend memaginasi,
        // ambil halaman sisanya lewat endpoint yang sama (bukan loader Calendar baru).
        if (!params.page && meta?.total && meta.total > rawItems.length) {
          const perPage = meta.perPage || rawItems.length || 1
          const lastPage = meta.lastPage || Math.ceil(meta.total / perPage)
          const remainingPages = Array.from(
            { length: Math.max(0, lastPage - 1) },
            (_, index) => index + 2,
          )
          const responses = await Promise.all(
            remainingPages.map((page) => api.getbydata('tasks', { ...requestParams, page })),
          )
          rawItems = [
            ...rawItems,
            ...responses.flatMap((pageResponse) => extractTasks(pageResponse.data).items),
          ]
        }

        const seenIds = new Set<string>()
        const normalizedTasks = rawItems
          .filter(isRecord)
          .filter((raw) => {
            const id = normalizeText(pick(raw, 'id', 'ID'))
            if (!id) return true
            if (seenIds.has(id)) return false
            seenIds.add(id)
            return true
          })
          .map(normalizeTask)
        // Daftar tugas cukup 1 endpoint (GET /tasks). sp_view_listtask sudah
        // mengembalikan nama jadi (owner, peluang/project_name, faskes/
        // hospital_name, contact_person), jadi FE tinggal render tanpa resolve
        // ke /project, /project/{id}, /project/leader, atau /tasks/assignedto.
        salesTasks.value = normalizedTasks
        if (meta) Object.assign(pagination, meta)
        rebuildCreatedByMe()
        return salesTasks.value
      },
    })
  }

  /** GET /api/tasks/fetchtaskbyid?id=<id>. */
  function fetchTaskById(id: number) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat detail tugas.',
      task: async () => {
        const response = await api.getbydata('tasks/fetchtaskbyid', { id })
        const raw = extractItem(response.data, ['task', 'result'])
        const normalizedTask = raw ? normalizeTask(raw) : null
        if (!normalizedTask) {
          selectedItem.value = null
          return selectedItem.value
        }

        const [taskWithOwner] = await resolveTaskOwners([normalizedTask])
        selectedItem.value =
          (await resolveTaskProjects([taskWithOwner ?? normalizedTask]))[0] ??
          taskWithOwner ??
          normalizedTask
        return selectedItem.value
      },
    })
  }

  /**
   * GET /api/tasks/filters
   *
   * Memuat opsi dropdown filter halaman list tugas: divisi, faskes, cabang,
   * dan owner. Opsi "Semua" dari BE dilewati karena FE memakai string kosong
   * sebagai nilai "tanpa filter" di select native. Faskes dapat dibatasi
   * cabang (cascade) lewat parameter opsional.
   */
  function fetchTaskFilters(params: { cabang?: string } = {}) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat opsi filter tugas.',
      task: async () => {
        const response = await api.get('tasks/filters', {
          params: {
            ...(params.cabang ? { cabang: params.cabang } : {}),
          },
        })
        const payload = isRecord(response.data) ? response.data : {}

        const pickValueLabel = <V extends string | number>(
          key: 'divisi' | 'faskes' | 'cabang' | 'owner',
          valueKey: 'value' | 'id',
          caster: (raw: unknown) => V,
        ): TaskFilterOption<V>[] =>
          extractList(payload, [key]).items
            .filter(isRecord)
            .filter((raw) => String(pick(raw, valueKey, 'value')).toLowerCase() !== 'all')
            .map((raw) => ({
              value: caster(pick(raw, valueKey, 'value')),
              label: pickString(raw, 'label', 'name'),
              kodeCabang: pickString(raw, 'kode_cabang', 'kodeCabang') || undefined,
              hospitalCount: pickNumber(raw, 'hospital_count') || null,
              matchNames: [pickString(raw, 'nama'), pickString(raw, 'alias'), pickString(raw, 'label', 'name')]
                .map((name) => name.trim())
                .filter(Boolean),
            }))
            .filter((opt) => opt.label)

        lookups.filters.divisi = pickValueLabel<string>('divisi', 'value', (raw) =>
          String(raw ?? '').trim(),
        ).filter((opt) => opt.value)
        lookups.filters.faskes = pickValueLabel<number>('faskes', 'value', (raw) =>
          Number(raw ?? 0),
        ).filter((opt) => opt.value > 0)
        lookups.filters.cabang = pickValueLabel<string>('cabang', 'value', (raw) =>
          String(raw ?? '').trim(),
        ).filter((opt) => opt.value)
        lookups.filters.owner = pickValueLabel<number>('owner', 'value', (raw) =>
          Number(raw ?? 0),
        ).filter((opt) => opt.value > 0)
      },
    })
  }

  /** GET data pendukung: status, priority, assignedto, project. */
  function fetchTaskLookups() {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data pendukung tugas.',
      task: async () => {
        const [status, priority, assignedTo, project] = await Promise.all([
          api.get('tasks/status'),
          api.get('tasks/priority'),
          api.get('tasks/assignedto'),
          api.get('tasks/project'),
        ])
        lookups.status = normalizeOptions(status.data, ['status'])
        lookups.priority = normalizeOptions(priority.data, ['priority'])
        lookups.assignedTo = normalizeOptions(assignedTo.data, ['assignedto', 'users'])
        lookups.project = normalizeOptions(project.data, ['projects'])
      },
    })
  }

  /**
   * POST /api/tasks/input dengan choice "i".
   * Mengembalikan null jika grup CreatedByMe tidak ada; error API dilempar kembali.
   */
  async function createTask(payload: TaskPayload): Promise<TaskDetails | null> {
    if (!canTask('tambah')) throw new Error('Akses tambah tugas ditolak.')
    const target = createdByMeGroup()
    if (!target?.data) return null

    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal menyimpan tugas.',
      task: async () => {
        const currentUserId = Number(authStore.user?.id)
        const userId = Number.isInteger(currentUserId) && currentUserId > 0 ? currentUserId : null
        if (!userId) throw new Error('ID owner dari user login tidak tersedia.')
        const requestData = buildTaskRequestData(payload, userId, 'i')

        const response = await api.postForm('tasks/input', requestData)
        const raw = extractItem(response.data, ['task', 'result'])
        const createdId = raw ? pickNumber(raw, 'id', 'ID') : 0

        // Ambil ulang dari API supaya daftar tidak pernah memakai fallback lokal/dummy.
        await fetchTasks()
        const newTask =
          (createdId > 0
            ? salesTasks.value.find((task) => task.id === createdId)
            : salesTasks.value.find(
                (task) =>
                  task.title === payload.title && task.projectId === payload.projectId,
              )) ?? null

        taskData.activeTask = target

        if (payload.projectId && payload.stageTo) {
          await syncProjectStage(payload.projectId, payload.stageTo)
          projectStages[payload.projectId] = payload.stageTo
          localStorage.setItem(projectStageStorageKey, JSON.stringify(projectStages))
        }

        return newTask
      },
    })
  }

  /**
   * Menuliskan perubahan stage dari form task ke tabel m_projects.
   *
   * sp_projects_crud menerima seluruh kolom sekaligus, bukan patch parsial —
   * mengirim stage_id saja akan menihilkan kolom lain. Karena itu payload
   * disusun ulang dari data peluang yang sedang tersimpan, dan hanya stage
   * (beserta probability yang melekat padanya) yang diganti.
   *
   * Kegagalan di sini tidak membatalkan penyimpanan task: task sudah tersimpan
   * di server, jadi error cukup dicatat dan dikembalikan sebagai false.
   */
  async function syncProjectStage(projectId: number, stageSlug: string): Promise<boolean> {
    const stageId = STAGE_SLUG_TO_ID[stageSlug]
    if (!stageId) return false

    let project = projectStore.items.find((item) => item.id === projectId)
    if (!project) {
      try {
        project = (await projectStore.fetchProjectById(projectId)) ?? undefined
      } catch {
        project = undefined
      }
    }
    if (!project) return false
    if (project.stageId === stageId) return true

    try {
      await projectStore.updateProject(projectId, {
        projects_name: project.projectName,
        company_id: project.companyId ?? null,
        contact_id: project.contactId ?? null,
        contact_ids: [],
        owner_id: project.ownerId ?? null,
        owner_name: project.ownerName ?? null,
        stage_id: stageId,
        currency: project.currency ?? null,
        amount_value: project.amountValue ?? null,
        expected_close_date: project.expectedCloseDate ?? null,
        priority: project.priority ?? null,
        competitor_id: project.competitorId ?? null,
        sumberdana_id: project.sumberdanaId ?? null,
        probability: STAGE_PROBABILITY[stageId] ?? project.probability ?? null,
        aktif: project.aktif ?? 1,
        idold: project.idold ?? null,
        division_code: project.divisionCode ?? null,
      })
      return true
    } catch (syncError) {
      console.warn('Stage peluang gagal diperbarui dari form task.', syncError)
      return false
    }
  }

  /** POST /api/tasks/input dengan choice "u" untuk memperbarui task sesuai tipenya. */
  async function updateTask(payload: TaskUpdatePayload): Promise<TaskDetails | null> {
    if (!canTask('koreksi')) throw new Error('Akses edit tugas ditolak.')
    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal memperbarui tugas.',
      task: async () => {
        const currentUserId = Number(authStore.user?.id)
        const userId = Number.isInteger(currentUserId) && currentUserId > 0 ? currentUserId : null
        if (!userId) throw new Error('ID owner dari user login tidak tersedia.')

        await api.postForm('tasks/input', buildTaskRequestData(payload, userId, 'u', payload.id))
        await fetchTasks()
        const updatedTask = salesTasks.value.find((task) => task.id === payload.id) ?? null
        selectedItem.value = updatedTask

        if (payload.projectId && payload.stageTo) {
          await syncProjectStage(payload.projectId, payload.stageTo)
          projectStages[payload.projectId] = payload.stageTo
          localStorage.setItem(projectStageStorageKey, JSON.stringify(projectStages))
        }

        return updatedTask
      },
    })
  }

  /** Kompatibilitas untuk pemanggil lama yang hanya membuat task Sales. */
  function createSalesTask(payload: TaskPayload) {
    return createTask({ ...payload, taskType: 'sales' })
  }

  const save = () => {
    if (!canTask('tambah')) return
    taskData.formSubmitted = true
    taskData.errors = []
    if (!taskData.title.trim()) {
      Swal.fire({
        icon: 'error',
        text: 'Silakan masukkan judul tugas.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }

    if (taskData.title.length < 5) {
      Swal.fire({
        icon: 'error',
        text: 'Judul tugas minimal terdiri dari 5 karakter.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }

    if (!taskData.subtitle.trim()) {
      Swal.fire({
        icon: 'error',
        text: 'Silakan masukkan judul sub-tugas.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }

    if (!taskData.description.trim()) {
      Swal.fire({
        icon: 'error',
        text: 'Please enter a description.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }

    if (taskData.description.length < 5) {
      Swal.fire({
        icon: 'error',
        text: 'Description must be at least 5 characters long.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }
    const createdByMeData = taskData.task.find((data) => data.value === 'CreatedByMe')
    if (!createdByMeData || !createdByMeData.data) {
      Swal.fire({
        icon: 'error',
        text: "Kategori 'CreatedByMe' tidak ditemukan dalam daftar tugas.",
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }
    const newId =
      createdByMeData.data.length > 0
        ? Math.max(...createdByMeData.data.map((item) => item.id)) + 1
        : 1
    const newTask: TaskDetails = {
      id: newId,
      title: taskData.title.trim(),
      subtitle: taskData.subtitle.trim(),
      description: taskData.description.trim(),
    }
    createdByMeData.data.push(newTask)

    void showSaveSuccess({ entity: 'Tugas' })
    taskData.title = ''
    taskData.subtitle = ''
    taskData.description = ''
  }

  /**
   * POST /api/tasks/input dengan choice "d". Menghapus task di server.
   *
   * BE memvalidasi due_date untuk semua choice: nilai bukan-string ditolak
   * 422. Sayangnya middleware ConvertEmptyStringsToNull Laravel mengubah ""
   * menjadi null sebelum controller membaca, jadi string kosong juga ditolak.
   * Kirim tanggal dummy yang valid — SP sp_tasks_crud dengan choice='d'
   * tidak membaca kolom due_date, jadi nilainya tidak berefek apa pun.
   */
  function deleteTask(id: number) {
    if (!canTask('hapus')) return Promise.reject(new Error('Akses hapus tugas ditolak.'))
    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal menghapus tugas.',
      task: async () => {
        const today = new Date().toISOString().slice(0, 10)
        await api.post('tasks/input', { choice: 'd', id, due_date: today })
        await fetchTasks()
        if (selectedItem.value?.id === id) selectedItem.value = null
        return true
      },
    })
  }

  const warningAlert = async (index: number) => {
    if (!canTask('hapus')) return
    const target = currentTask.value?.data?.[index]
    if (!target) return

    const result = await Swal.fire({
      icon: 'warning',
      title: 'Hapus tugas ini?',
      text: `"${target.title}" akan dihapus permanen dan tidak bisa dikembalikan.`,
      showCancelButton: true,
      cancelButtonText: 'Batal',
      confirmButtonText: 'Ya, hapus',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: 'var(--theme-default)',
      reverseButtons: true,
      focusCancel: true,
    })
    if (!result.isConfirmed) return

    // Hapus di server dulu; daftar baru di-refresh oleh deleteTask lewat
    // fetchTasks() sehingga tampilan selalu mencerminkan isi database.
    try {
      await deleteTask(target.id)
    } catch {
      Swal.fire({
        icon: 'error',
        text: error.value ?? 'Tugas gagal dihapus. Silakan coba lagi.',
        confirmButtonColor: 'var(--theme-default)',
      })
      return
    }

    Swal.fire({
      icon: 'success',
      text: 'Tugas berhasil dihapus.',
      confirmButtonColor: 'var(--theme-default)',
      timer: 1800,
      showConfirmButton: false,
    })
  }

  return {
    taskData,
    currentTask,
    projectList,
    projectStages,
    selectedItem,
    loading,
    submitting,
    error,
    pagination,
    lookups,
    setActive,
    warningAlert,
    save,
    fetchTasks,
    fetchTaskById,
    fetchTaskLookups,
    fetchTaskFilters,
    fetchTaskFormLookups,
    fetchTaskContacts,
    lookupSearching,
    searchTaskPeluang,
    searchTaskProduk,
    searchTaskFaskes,
    createTask,
    updateTask,
    deleteTask,
    syncProjectStage,
    createSalesTask,
  }
})
