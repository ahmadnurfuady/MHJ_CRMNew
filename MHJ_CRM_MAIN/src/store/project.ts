import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { api } from '@/api'
import {
  assertApiOperationSucceeded,
  extractItem,
  extractList,
  isRecord,
  normalizeOptions,
  pick,
  pickString,
  type Dict
} from '@/api/response'
import { runApiAction } from '@/store/apiAction'
import type { ListParams, Pagination } from '@/types/api'
import type { Profile, ProjectContact, ProjectProductDetail, Projects } from '@/types/project'
import type { Select } from '@/types/common'
import { canProject } from '@/module/project/projectPermission'

export interface DivisiOption extends Select {
  code: string
}

export interface BarangOption extends Select {
  code: string
  divisiCode: string
  price: number
}

/** Faskes dari endpoint /project/faskes: nama + alamat (sudah terfilter per user). */
export interface FaskesOption extends Select {
  address: string
  hospitalType: string
  industry: string
  kdKelurahan: string
}

/** Satu baris rekap per tahap dari BE (`stages[]` pada GET /api/project). */
export interface PeluangStageSummary {
  status: string
  stageId: number | null
  stageName: string
  quantity: number
  totalValue: number
}

/**
 * Ringkasan peluang dari BE (`ringkasan` pada GET /api/project). Dihitung di BE
 * atas SELURUH peluang yang bisa diakses user, jadi FE tinggal menampilkan.
 */
export interface PeluangRingkasan {
  totalPeluang: number
  totalValue: number
  valueAktif: number
  totalAktif: number
  valueLostCancel: number
  totalLostCancel: number
  stageTerbanyak: { status: string; stageName: string; quantity: number; totalValue: number } | null
}

// Gambar placeholder karena tabel projects belum memiliki kolom banner.
const DEFAULT_BANNER = 'project/list/1.png'

// Pipeline Project memakai ProjectController berdedikasi (prefix /project).
const ENDPOINT = 'project'

/** Payload form Project; sebelum dikirim dipetakan ke kontrak legacy DealsController. */
export interface ProjectPayload {
  projects_name: string
  /** true = nama disusun backend (format tunggal WEB & APK); projects_name hanya cadangan. */
  auto_name?: boolean
  company_id: number | null
  contact_id: number | null
  contact_ids: number[]
  owner_id: number | null
  owner_name: string | null
  stage_id: number | null
  currency: string | null
  amount_value: number | null
  expected_close_date: string | null
  priority: number | null
  competitor_id: number | null
  sumberdana_id: number | null
  probability: number | null
  aktif: number
  idold: number | null
  created_by: number | null
  updated_by?: number | null
  division_code: string | null
  product_names: string[]
  product_details: ProjectProductPayload[]
  quantity: number
  unit_price: number
  lost_reasons: string[]
  notes: string | null
  address?: string | null
  kd_kelurahan?: string | null
  timeline: ProjectTimelinePayload[]
}

export interface ProjectProductPayload {
  product_code: string
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
}

export interface ProjectTimelinePayload {
  date: string
  activity: string
}

const PIPELINE_STAGES: Record<number, string> = {
  1: 'Qualified',
  2: 'Presentation/Demo',
  3: 'Quotation',
  4: 'Negotiation',
  5: 'Closed Won',
  6: 'Closed Lost',
  7: 'Closed Cancel'
}

/** Mengubah nama status menjadi slug, mis. "Closed Won" menjadi "closed_won". */
function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function optionalNumber(raw: Dict, ...keys: string[]): number | undefined {
  const value = pick(raw, ...keys)
  if (value === undefined || value === '') return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function normalizedText(value: unknown): string {
  return String(value ?? '').trim()
}

function sameNumber(actual: number | undefined, expected: number | null | undefined): boolean {
  if (expected === undefined) return true
  if (expected === null) return actual === undefined
  return actual !== undefined && Math.abs(actual - expected) < 0.000001
}

function sameDate(actual: string | undefined, expected: string | null | undefined): boolean {
  if (expected === undefined) return true
  if (expected === null) return !actual
  return normalizedText(actual).slice(0, 10) === normalizedText(expected).slice(0, 10)
}

function projectMatchesPayload(project: Projects, payload: Partial<ProjectPayload>): boolean {
  return (payload.projects_name === undefined || payload.auto_name || normalizedText(project.projectName) === normalizedText(payload.projects_name))
    && sameNumber(project.companyId, payload.company_id)
    && sameNumber(project.contactId, payload.contact_id)
    && sameNumber(project.ownerId, payload.owner_id)
    && sameNumber(project.stageId, payload.stage_id)
    && (payload.currency === undefined || normalizedText(project.currency) === normalizedText(payload.currency))
    && sameNumber(project.amountValue, payload.amount_value)
    && sameDate(project.expectedCloseDate, payload.expected_close_date)
    && sameNumber(project.priority, payload.priority)
    && sameNumber(project.competitorId, payload.competitor_id)
    && sameNumber(project.sumberdanaId, payload.sumberdana_id)
    && sameNumber(project.probability, payload.probability)
    && sameNumber(project.aktif, payload.aktif)
    && (payload.division_code === undefined || normalizedText(project.divisionCode) === normalizedText(payload.division_code))
    && (payload.notes === undefined || normalizedText(project.notes) === normalizedText(payload.notes))
}

/** Mengubah created_at menjadi tanggal yang mudah dibaca, mis. "29 Apr 2026". */
function formatDate(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

function normalizeProjectContacts(raw: Dict): ProjectContact[] {
  const result: ProjectContact[] = []
  const source = pick(
    raw,
    'contacts',
    'project_contacts',
    'deal_contacts',
    'contact_list',
    'contact_names',
    'contacts_name'
  )

  let values: unknown[] = []
  if (Array.isArray(source)) values = source
  else if (isRecord(source)) values = Object.values(source)
  else if (typeof source === 'string' && source.trim()) {
    try {
      const parsed: unknown = JSON.parse(source)
      values = Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      values = source.split(/[,;|]/).map((name) => ({ name: name.trim() }))
    }
  }

  values.forEach((value) => {
    if (typeof value === 'string') {
      if (value.trim()) result.push({ name: value.trim() })
      return
    }
    if (!isRecord(value)) return
    const firstName = pickString(value, 'first_name', 'firstName')
    const lastName = pickString(value, 'last_name', 'lastName')
    const name =
      pickString(value, 'contact_name', 'name', 'full_name', 'label') ||
      `${firstName} ${lastName}`.trim()
    if (!name) return
    result.push({
      id: optionalNumber(value, 'contact_id', 'id', 'ID'),
      name,
      phone: pickString(value, 'contact_phone', 'phone', 'telephone_1', 'mobile'),
      jobTitle: pickString(value, 'job_title', 'position', 'jabatan') || undefined,
      gender: pickString(value, 'gender', 'jenis_kelamin') || undefined
    })
  })

  const contactName = pickString(raw, 'contact_name')
  if (contactName && !result.some((contact) => contact.name === contactName)) {
    result.unshift({
      id: optionalNumber(raw, 'contact_id'),
      name: contactName,
      phone: pickString(raw, 'contact_phone', 'phone', 'telephone_1', 'mobile'),
      gender: pickString(raw, 'contact_gender', 'gender') || undefined
    })
  }

  return result.filter(
    (contact, index, contacts) =>
      contacts.findIndex((candidate) =>
        contact.id && candidate.id
          ? candidate.id === contact.id
          : candidate.name.toLocaleLowerCase('id-ID') === contact.name.toLocaleLowerCase('id-ID')
      ) === index
  )
}

function normalizeProjectProducts(raw: Dict): ProjectProductDetail[] {
  const source = pick(raw, 'product_details', 'project_products', 'deal_products', 'products')
  let values: unknown[] = []

  if (Array.isArray(source)) values = source
  else if (isRecord(source)) values = Object.values(source)
  else if (typeof source === 'string' && source.trim()) {
    try {
      const parsed: unknown = JSON.parse(source)
      values = Array.isArray(parsed) ? parsed : []
    } catch {
      values = []
    }
  }

  return values.flatMap((value) => {
    if (!isRecord(value)) return []
    const name = pickString(value, 'product_name', 'name', 'label', 'NamaBrg', 'nama_barang')
    if (!name) return []
    return [{
      // Response barangs/products memakai `idbarang` / `id` sebagai kode produk
      // (mis. "AKDPN-001"); tanpa ini code jadi undefined dan form edit gagal
      // mencocokkan produk untuk dipilih ulang.
      code: pickString(value, 'product_code', 'code', 'value', 'KodeBrg', 'idbarang', 'idBarang', 'id', 'ID') || undefined,
      name,
      quantity: optionalNumber(value, 'quantity', 'qty') ?? 1,
      unitPrice: optionalNumber(value, 'unit_price', 'price', 'harga', 'harga_satuan') ?? 0,
      imageUrl: pickString(value, 'image_url', 'imageUrl') || undefined
    }]
  })
}

/** Mengubah satu baris dbo.m_projects / view project menjadi model tampilan. */
export function normalizeProject(raw: Dict): Projects {
  const ownerName = pickString(
    raw,
    'owner_name',
    'leader_name',
    'sales_name',
    'pic_name',
    'created_by_name'
  )
  const stageId = optionalNumber(raw, 'stage_id', 'pipeline_id', 'status_id')
  const stageName =
    pickString(raw, 'stage_name', 'pipeline_name', 'status_name', 'stage', 'status') ||
    PIPELINE_STAGES[stageId ?? 0] ||
    ''
  const ownerId = optionalNumber(raw, 'leader_id', 'owner_id')
  const amountValue = optionalNumber(
    raw,
    'amount_value',
    'project_value',
    'deal_value',
    'total_value',
    'value',
    'amount',
    'budget',
    'nilai'
  )
  const currency = pickString(raw, 'currency') || 'IDR'
  const expectedCloseDate = pickString(raw, 'expected_close_date')
  const probability = optionalNumber(raw, 'probability')
  const companyName = pickString(
    raw,
    'company_name',
    'hospital_name',
    'rumah_sakit_name',
    'customer_name'
  )
  const createdAt = pickString(raw, 'created_at', 'created_date', 'date_created')
  const updatedAt = pickString(
    raw,
    'updated_at',
    'modified_at',
    'last_updated_at',
    'last_update',
    'updated_date'
  )
  const stageEnteredAt = pickString(
    raw,
    'stage_entered_at',
    'stage_changed_at',
    'stage_started_at',
    'pipeline_entered_at',
    'pipeline_changed_at',
    'status_changed_at'
  )
  const contacts = normalizeProjectContacts(raw)
  const productDetails = normalizeProjectProducts(raw)

  return {
    id: optionalNumber(raw, 'id', 'ID') ?? 0,
    // API /deals masih memakai nama legacy `deal_name` untuk dbo.m_projects.
    projectName: pickString(raw, 'projects_name', 'deal_name', 'project_name'),
    dealName: pickString(raw, 'deal_name'),
    projectDescription: companyName,
    projectBanner: DEFAULT_BANNER,
    date: formatDate(createdAt),
    progress: probability ?? 0,
    status: toSlug(stageName) || String(stageId ?? ''),
    budget: amountValue !== undefined ? `${currency} ${amountValue.toLocaleString('id-ID')}` : '',
    projectValue: amountValue ?? 0,
    companyId: optionalNumber(raw, 'company_id'),
    companyName,
    contactId: optionalNumber(raw, 'contact_id'),
    contactName: pickString(raw, 'contact_name'),
    contacts,
    ownerId,
    ownerName,
    ownerJabatan: pickString(raw, 'owner_jabatan') || undefined,
    ownerAlias: pickString(raw, 'owner_alias') || undefined,
    ownerJabatanLevel: optionalNumber(raw, 'owner_jabatan_level'),
    stageId,
    stageName,
    currency,
    amountValue,
    expectedCloseDate,
    priority: optionalNumber(raw, 'priority'),
    competitorId: optionalNumber(raw, 'competitor_id'),
    competitorName: pickString(raw, 'competitor_name'),
    sumberdanaId: optionalNumber(raw, 'sumberdana_id'),
    sumberdanaName: pickString(raw, 'sumberdana_name'),
    probability,
    aktif: optionalNumber(raw, 'aktif'),
    idold: optionalNumber(raw, 'idold'),
    divisionCode: pickString(raw, 'division_code'),
    productNames: pickString(raw, 'product_names', 'deal_name'),
    productDetails,
    lostReasons: pickString(raw, 'lost_reasons'),
    teamMember: ownerName ? [{ name: ownerName } as Profile] : [],
    // Nama user pembuat/pengubah dari hasil JOIN BE. Sengaja TIDAK fallback
    // ke `created_by`/`updated_by` karena isinya hanya id numerik — kalau nama
    // tidak tersedia, biarkan kosong agar UI menampilkan "Belum tersedia".
    createdBy: pickString(raw, 'created_by_name', 'createdby_name', 'created_user_name'),
    updatedBy: pickString(raw, 'updated_by_name', 'updatedby_name', 'updated_user_name'),
    createdAt,
    updatedAt: updatedAt || createdAt,
    stageEnteredAt: stageEnteredAt || updatedAt || createdAt,
    stalledDays: optionalNumber(raw, 'stalled_days', 'stalledDays'),
    quantity: optionalNumber(raw, 'quantity', 'qty'),
    unitPrice: optionalNumber(raw, 'unit_price', 'price', 'harga'),
    notes: pickString(raw, 'notes', 'note', 'description'),
    contactPhone: pickString(raw, 'contact_phone', 'phone', 'telephone_1', 'mobile'),
    serialNumber: pickString(raw, 'serial_number', 'serialNumber', 'no_serial', 'nomor_seri'),
    address: pickString(raw, 'address'),
    kdKelurahan: pickString(raw, 'kd_kelurahan')
  }
}

export const useProjectStore = defineStore('project', () => {
  const items = ref<Projects[]>([])
  const summaryItems = ref<Projects[]>([])
  // Ringkasan + rekap per tahap dari BE (dihitung atas seluruh peluang user).
  const ringkasan = ref<PeluangRingkasan | null>(null)
  const stageSummaries = ref<PeluangStageSummary[]>([])
  const selectedItem = ref<Projects | null>(null)
  const selectedDetail = ref<Dict | null>(null)
  const selectedTasks = ref<Dict[]>([])
  const selectedDetails = ref<Dict[]>([])
  const createModalOpen = ref(false)
  const createModalHospital = ref<{ id: number; name: string } | null>(null)
  const loading = ref(false)
  const summaryLoading = ref(false)
  const submitting = ref(false)
  const error = ref<string | null>(null)
  const pagination = reactive<Pagination>({
    page: 1,
    perPage: 10,
    total: 0,
    lastPage: 1
  })
  // Menandai bahwa daftar sudah pernah berhasil dimuat dari API.
  const loaded = ref(false)
  const lastParams = ref<ListParams>({})

  function openCreateModal(hospital?: { id: number; name: string }) {
    if (!canProject('tambah')) return
    createModalHospital.value = hospital ?? null
    createModalOpen.value = true
  }

  function closeCreateModal() {
    createModalOpen.value = false
    createModalHospital.value = null
  }

  // Data pendukung yang dipakai form project.
  const lookups = reactive<{
    owner: Select[]
    /** Kandidat owner peluang: user login + atasannya (hirarki ke atas). */
    ownerCandidates: Select[]
    competitor: Select[]
    sumberdana: Select[]
    divisi: DivisiOption[]
    barang: BarangOption[]
    /** Faskes untuk form tambah peluang; difilter hak akses user login. */
    faskes: FaskesOption[]
    /** Kontak PIC untuk faskes yang sedang dipilih di form. */
    contactsByFaskes: Select[]
  }>({
    owner: [],
    ownerCandidates: [],
    competitor: [],
    sumberdana: [],
    divisi: [],
    barang: [],
    faskes: [],
    contactsByFaskes: []
  })

  // Status & guard urutan untuk pencarian faskes server-side (dropdown form peluang).
  const faskesSearching = ref(false)
  let faskesSearchSeq = 0
  /**
   * Ambil `ringkasan` + `stages` dari body respons GET /api/project (bila ada)
   * dan simpan dalam bentuk camelCase. Dipakai kartu Ringkasan Peluang & tab
   * tahap supaya angkanya memakai hitungan BE (seluruh peluang), bukan hitung
   * ulang di FE.
   */
  function captureSummaryAggregates(data: unknown) {
    ringkasan.value = null
    stageSummaries.value = []
    if (!isRecord(data)) return

    const r = isRecord(data.ringkasan) ? data.ringkasan : null
    if (r) {
      const t = isRecord(r.stage_terbanyak) ? r.stage_terbanyak : null
      ringkasan.value = {
        totalPeluang: Number(r.total_peluang ?? 0) || 0,
        totalValue: Number(r.total_value ?? 0) || 0,
        valueAktif: Number(r.value_aktif ?? 0) || 0,
        totalAktif: Number(r.total_aktif ?? 0) || 0,
        valueLostCancel: Number(r.value_lostcancel ?? 0) || 0,
        totalLostCancel: Number(r.total_lostcancel ?? 0) || 0,
        stageTerbanyak: t
          ? {
              status: String(t.status ?? ''),
              stageName: String(t.stage_name ?? ''),
              quantity: Number(t.jumlah ?? 0) || 0,
              totalValue: Number(t.value ?? 0) || 0,
            }
          : null,
      }
    }

    const list = Array.isArray(data.stages) ? data.stages : []
    stageSummaries.value = list.filter(isRecord).map((s) => ({
      status: toSlug(String(s.status ?? '')),
      stageId: s.stage_id === null || s.stage_id === undefined ? null : Number(s.stage_id),
      stageName: String(s.stage_name ?? ''),
      quantity: Number(s.jumlah ?? 0) || 0,
      totalValue: Number(s.value ?? 0) || 0,
    }))
  }

  /** GET /api/project. */
  function fetchProjects(params: ListParams = {}) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data peluang.',
      task: async () => {
        const response = await api.getbydata(ENDPOINT, { ...params })
        const { items: rawItems, meta } = extractList(response.data, [
          'deals',
          'projects',
          'companies'
        ])
        items.value = rawItems.filter(isRecord).map(normalizeProject)
        captureSummaryAggregates(response.data)
        if (meta) Object.assign(pagination, meta)
        lastParams.value = params
        loaded.value = true
        return items.value
      }
    })
  }

  /** Satu panggilan ke GET /api/project (per_page=1000) untuk KPI, stage, dan daftar. */
  async function fetchProjectSummary() {
    summaryLoading.value = true
    try {
      const response = await api.getbydata(ENDPOINT)
      const { items: rawItems, meta } = extractList(response.data, [
        'deals',
        'projects',
        'companies'
      ])
      const normalized = rawItems.filter(isRecord).map(normalizeProject)
      summaryItems.value = normalized
      items.value = normalized
      captureSummaryAggregates(response.data)
      if (meta) Object.assign(pagination, meta)
      loaded.value = true
      return summaryItems.value
    } catch {
      if (!summaryItems.value.length) summaryItems.value = [...items.value]
      return summaryItems.value
    } finally {
      summaryLoading.value = false
    }
  }

  /**
   * Cari peluang langsung ke BE (GET /api/project?search=...). Dipakai sebagai
   * fallback ketika kata kunci tidak ditemukan di data yang sudah dimuat.
   * Sengaja tidak mengubah state store (items/summary/ringkasan/pagination).
   */
  async function searchProjects(search: string, perPage = 100): Promise<Projects[]> {
    const response = await api.getbydata(ENDPOINT, { page: 1, per_page: perPage, search })
    const { items: rawItems } = extractList(response.data, ['deals', 'projects', 'companies'])
    return rawItems.filter(isRecord).map(normalizeProject)
  }

  /**
   * Peluang milik satu anggota tim (filter pemilik di list peluang).
   * GET /api/project?userid=<id> mengembalikan peluang anggota tsb + bawahannya
   * (tanpa batas 100 baris list awal), lalu disaring ke owner_id persis.
   * Tidak mengubah state store (items/summary/ringkasan/pagination).
   */
  async function fetchProjectsByOwner(ownerId: number, perPage = 1000): Promise<Projects[]> {
    const response = await api.getbydata(ENDPOINT, { page: 1, per_page: perPage, userid: ownerId })
    const { items: rawItems } = extractList(response.data, ['deals', 'projects', 'companies'])
    return rawItems
      .filter(isRecord)
      .map(normalizeProject)
      .filter((project) => Number(project.ownerId) === ownerId)
  }

  /** GET /api/project/fetchprojectbyid. */
  function fetchProjectById(id: number) {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat detail peluang.',
      task: async () => {
        const response = await api.getbydata(`${ENDPOINT}/fetchprojectbyid`, {
          id
        })
        const detail = extractItem(response.data, ['detail'])
        const raw = detail ?? extractItem(response.data, ['deal', 'deals', 'project', 'projects'])
        const taskResult = extractList(response.data, ['taskassoc'])
        selectedDetail.value = detail
        selectedTasks.value = taskResult.items.filter(isRecord)
        selectedDetails.value = selectedTasks.value.map((task) => ({
          ...task,
          activity: pickString(task, 'activity', 'task_name', 'title'),
          activity_date: pickString(task, 'activity_date', 'due_date', 'created_at'),
          activity_description: pickString(task, 'activity_description', 'description', 'notes')
        }))
        selectedItem.value = raw ? normalizeProject(raw) : null
        return selectedItem.value
      }
    })
  }

  /** GET /api/project/namapreview — nama peluang otomatis versi backend. */
  async function previewProjectName(companyId: number, productCodes: string[]): Promise<string> {
    const response = await api.get(`${ENDPOINT}/namapreview`, {
      params: { company_id: companyId, produk: productCodes.join(',') },
    })
    return String((response.data as { name?: unknown })?.name ?? '').trim()
  }

  /** POST /api/project/input dengan choice "i", lalu ambil ulang baris lengkapnya. */
  function createProject(payload: ProjectPayload) {
    if (!canProject('tambah')) return Promise.reject(new Error('Akses tambah peluang ditolak.'))
    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal menyimpan peluang.',
      task: async () => {
        const response = await api.post(`${ENDPOINT}/input`, {
          choice: 'i',
          // Alias nama legacy ikut dikirim berdampingan dengan payload asli untuk jaga-jaga.
          deal_name: payload.projects_name,
          pipeline_id: payload.stage_id,
          source_id: null,
          ...payload
        })
        const raw = extractItem(response.data, ['deal', 'deals', 'project', 'projects', 'result'])
        const newId = raw ? optionalNumber(raw, 'id') : undefined

        let created: Projects | null = null
        if (newId) {
          try {
            created = await fetchProjectById(newId)
          } catch {
            created = null
          }
        }

        if (created) {
          await fetchProjectSummary()
        } else {
          await fetchProjects(lastParams.value)
          await fetchProjectSummary()
        }
        return created
      }
    })
  }

  /** POST /api/project/input dengan choice "u", lalu ambil ulang baris lengkapnya. */
  function updateProject(id: number, payload: Partial<ProjectPayload>) {
    if (!canProject('koreksi')) return Promise.reject(new Error('Akses edit peluang ditolak.'))
    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal memperbarui peluang.',
      task: async () => {
        const response = await api.post(`${ENDPOINT}/input`, {
          choice: 'u',
          id,
          deal_name: payload.projects_name,
          pipeline_id: payload.stage_id,
          source_id: null,
          ...payload
        })
        assertApiOperationSucceeded(response.data)

        let updated: Projects | null = null
        try {
          updated = await fetchProjectById(id)
        } catch {
          updated = null
        }

        if (updated && projectMatchesPayload(updated, payload)) {
          await fetchProjectSummary()
          if (selectedItem.value?.id === id) selectedItem.value = updated
          return updated
        }

        throw new Error('Perubahan peluang belum tersimpan di server. Silakan coba lagi.')
      }
    })
  }

  /** POST /api/project/input dengan choice "d". */
  function deleteProject(id: number) {
    if (!canProject('hapus')) return Promise.reject(new Error('Akses hapus peluang ditolak.'))
    return runApiAction({
      flag: submitting,
      error,
      fallbackMessage: 'Gagal menghapus peluang.',
      task: async () => {
        await api.post(`${ENDPOINT}/input`, { choice: 'd', id })
        await fetchProjectSummary()
        if (selectedItem.value?.id === id) selectedItem.value = null
      }
    })
  }

  /** GET /api/project/leader. Dipakai sebagai master Penanggung Jawab. */
  async function fetchProjectLeaders() {
    const response = await api.get(`${ENDPOINT}/leader`)
    lookups.owner = normalizeOptions(response.data, ['leaders', 'leader', 'users']).filter(
      (option) => option.value && option.label
    )
    return lookups.owner
  }

  /**
   * GET /api/project/ownercandidates. Daftar akun yang boleh dijadikan Owner
   * peluang: user yang sedang login + seluruh atasannya pada rantai jabatan.
   * Metadata jabatan (nama, alias, level) ikut dibawa supaya FE bisa
   * menampilkan "Nama (DBD · L0)" di dropdown.
   */
  async function fetchOwnerCandidates() {
    const response = await api.get(`${ENDPOINT}/ownercandidates`)
    const base = normalizeOptions(response.data, [
      'candidates',
      'leaders',
      'leader',
      'users'
    ])

    // Ekstrak raw array untuk mengambil field tambahan (alias, jabatan_level,
    // nama_jabatan) yang dibuang normalizeOptions.
    const raw = (response.data as unknown)
    const list = Array.isArray(raw)
      ? raw
      : (Array.isArray((raw as Record<string, unknown>)?.candidates)
          ? ((raw as Record<string, unknown>).candidates as unknown[])
          : [])
    const metaByValue = new Map<string, {
      alias: string | null
      level: number | null
      jabatan: string | null
    }>()
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const r = item as Record<string, unknown>
      const value = String(r.value ?? r.id ?? '')
      if (!value) continue
      const level = r.jabatan_level
      metaByValue.set(value, {
        alias: typeof r.jabatan_alias === 'string' ? r.jabatan_alias : null,
        jabatan: typeof r.nama_jabatan === 'string' ? r.nama_jabatan : null,
        level: typeof level === 'number'
          ? level
          : (level === null || level === undefined ? null : Number(level))
      })
    }

    const enriched: Select[] = base
      .filter((option) => option.value && option.label)
      .map((option) => {
        const meta = metaByValue.get(String(option.value))
        if (!meta) return option as Select
        // Komponen Select hanya merender `option[displayKey]` sebagai teks
        // tunggal, jadi info alias + level dirangkai ke dalam label itu
        // sendiri agar langsung tampil di dropdown.
        const chips: string[] = []
        if (meta.alias) chips.push(meta.alias)
        if (meta.level !== null && meta.level !== undefined) chips.push(`L${meta.level}`)
        const label = chips.length ? `${option.label} (${chips.join(' · ')})` : option.label
        return { ...option, label, ...meta } satisfies Select
      })

    // Urutkan dari level jabatan paling atas (root = L0) ke paling bawah;
    // dalam level yang sama, tetap alfabetis berdasarkan label.
    enriched.sort((a, b) => {
      const la = a.level ?? Number.MAX_SAFE_INTEGER
      const lb = b.level ?? Number.MAX_SAFE_INTEGER
      if (la !== lb) return la - lb
      return a.label.localeCompare(b.label, 'id')
    })

    lookups.ownerCandidates = enriched
    return lookups.ownerCandidates
  }

  /**
   * GET /api/project/faskes. Mengambil daftar faskes/rumah sakit yang menjadi
   * tanggung jawab user login (BE memakai sp_view_listhospital_v2) untuk
   * dropdown Faskes di form tambah peluang.
   */
  async function fetchFaskes(params: { search?: string } = {}) {
    // Guard urutan: hanya respons permintaan TERAKHIR yang dipakai, supaya
    // ketikan cepat tidak tertimpa hasil request lama yang datang belakangan.
    const seq = ++faskesSearchSeq
    faskesSearching.value = true
    let response
    try {
      response = await api.getbydata(`${ENDPOINT}/faskes`, params as Dict)
    } catch {
      if (seq === faskesSearchSeq) faskesSearching.value = false
      return lookups.faskes
    }
    if (seq !== faskesSearchSeq) return lookups.faskes
    const raw = response.data as unknown
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.faskes)
        ? ((raw as Record<string, unknown>).faskes as unknown[])
        : Array.isArray((raw as Record<string, unknown>)?.list)
          ? ((raw as Record<string, unknown>).list as unknown[])
          : []
    const options: FaskesOption[] = list
      .filter(isRecord)
      .map((row) => {
        const r = row as Record<string, unknown>
        return {
          value: Number(r.value ?? r.id ?? 0),
          label: pickString(r, 'label', 'company_name', 'name') ?? '',
          address: pickString(r, 'address', 'Address') ?? '',
          hospitalType: pickString(r, 'hospital_type', 'hospitalType', 'type') ?? '',
          industry: pickString(r, 'industry', 'Industry') ?? '',
          kdKelurahan: pickString(r, 'kd_kelurahan', 'kdKelurahan') ?? ''
        }
      })
      .filter((option) => option.value && option.label)
    lookups.faskes = options
    faskesSearching.value = false
    return lookups.faskes
  }

  /**
   * GET /api/project/contactsbyfaskes?company_id=... Daftar kontak PIC milik
   * faskes yang sedang dipilih di form tambah peluang.
   */
  async function fetchContactsByFaskes(companyId: number | null) {
    if (!companyId || companyId <= 0) {
      lookups.contactsByFaskes = []
      return lookups.contactsByFaskes
    }
    const response = await api.getbydata(`${ENDPOINT}/contactsbyfaskes`, { company_id: companyId })
    const raw = response.data as unknown
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.contacts)
        ? ((raw as Record<string, unknown>).contacts as unknown[])
        : Array.isArray((raw as Record<string, unknown>)?.list)
          ? ((raw as Record<string, unknown>).list as unknown[])
          : []
    const options: Select[] = list
      .filter(isRecord)
      .map((row) => {
        const r = row as Record<string, unknown>
        return {
          value: Number(r.value ?? r.id ?? 0),
          label: pickString(r, 'label', 'full_name', 'name') ?? ''
        }
      })
      .filter((option) => option.value && option.label)
    lookups.contactsByFaskes = options
    return lookups.contactsByFaskes
  }

  /** GET /api/project/leader, /api/project/competitor, /api/project/sumberdana. */
  function fetchProjectLookups() {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data pendukung peluang.',
      task: async () => {
        await fetchProjectLeaders()

        // Kandidat owner tidak boleh menggagalkan pemuatan lookup lain.
        try {
          await fetchOwnerCandidates()
        } catch (ownerError) {
          console.warn('Endpoint kandidat owner tidak tersedia.', ownerError)
          lookups.ownerCandidates = []
        }

        try {
          const competitorResponse = await api.get('project/competitor')
          const competitorOptions = normalizeOptions(competitorResponse.data, [
            'competitors',
            'competitor'
          ]).filter((option) => option.value && option.label)
          lookups.competitor = competitorOptions
        } catch (lookupError) {
          console.warn('Endpoint kompetitor tidak tersedia.', lookupError)
          lookups.competitor = []
        }

        try {
          const sumberdanaResponse = await api.get('project/sumberdana')
          const sumberdanaOptions = normalizeOptions(sumberdanaResponse.data, [
            'sumberdana'
          ]).filter((option) => option.value && option.label)
          lookups.sumberdana = sumberdanaOptions
        } catch (lookupError) {
          console.warn('Endpoint sumber pendanaan tidak tersedia.', lookupError)
          lookups.sumberdana = []
        }
      }
    })
  }

  /** GET /api/project/devisi & /api/project/barang, dipakai lintas form (Project, Task). */
  function fetchProjectCatalog() {
    return runApiAction({
      flag: loading,
      error,
      fallbackMessage: 'Gagal memuat data divisi/produk.',
      task: async () => {
        try {
          const devisiResponse = await api.get('project/devisi')
          const devisiItems = extractList(devisiResponse.data, ['devisi']).items.filter(isRecord)
          const divisiOptions: DivisiOption[] = devisiItems
            .map((raw) => {
              const code = String(pickString(raw, 'KodeDevisi', 'kode_devisi', 'kode') ?? '').trim()
              const nama = pickString(raw, 'NamaDevisi', 'nama_devisi', 'nama') ?? code
              const alias = pickString(raw, 'NamaAlias', 'nama_alias', 'alias')
              const label = (alias?.trim() || nama || code).trim()
              return { value: code, label, code }
            })
            // Entri "none" dari master data bukan divisi sungguhan, jangan tampil di dropdown.
            .filter((option) => option.value && option.label && option.label.toLowerCase() !== 'none')
          lookups.divisi = divisiOptions
        } catch (lookupError) {
          console.warn('Endpoint devisi tidak tersedia.', lookupError)
          lookups.divisi = []
        }

        try {
          const barangResponse = await api.get('project/barang')
          const barangItems = extractList(barangResponse.data, ['barang']).items.filter(isRecord)
          const barangOptions: BarangOption[] = barangItems
            // dbo.barang nonaktif tidak perlu muncul di dropdown produk aktif.
            .filter((raw) => pickString(raw, 'NonAktif', 'nonaktif') !== '1')
            .map((raw) => {
              const code = pickString(raw, 'KodeBrg', 'KodeBarang', 'kode_barang', 'Kode', 'kode', 'id', 'ID')
              const label = pickString(raw, 'NamaBrg', 'NamaBarang', 'nama_barang', 'Nama', 'nama', 'name', 'label')
              const divisiCode = pickString(
                raw,
                'KodeDevisi',
                'kode_devisi',
                'kd_devisi',
                'divisi',
                'DivisiCode',
                'division_code'
              )
              const priceValue = pick(
                raw,
                'HrgJual_1',
                'HrgJual1',
                'Harga',
                'harga',
                'HargaSatuan',
                'harga_satuan',
                'price',
                'unit_price'
              )
              const price = Number(priceValue)
              return {
                value: code || label,
                label,
                code,
                divisiCode,
                price: Number.isFinite(price) ? price : 0
              }
            })
            .filter((option) => option.label)
          lookups.barang = barangOptions
        } catch (lookupError) {
          console.warn('Endpoint barang tidak tersedia.', lookupError)
          lookups.barang = []
        }
      }
    })
  }

  return {
    items,
    summaryItems,
    ringkasan,
    stageSummaries,
    selectedItem,
    selectedDetail,
    selectedTasks,
    selectedDetails,
    createModalOpen,
    createModalHospital,
    loading,
    summaryLoading,
    submitting,
    error,
    pagination,
    loaded,
    lookups,
    openCreateModal,
    closeCreateModal,
    fetchProjects,
    fetchProjectSummary,
    searchProjects,
    fetchProjectsByOwner,
    fetchProjectLeaders,
    fetchOwnerCandidates,
    fetchProjectById,
    createProject,
    previewProjectName,
    updateProject,
    deleteProject,
    fetchProjectLookups,
    fetchProjectCatalog,
    fetchFaskes,
    faskesSearching,
    fetchContactsByFaskes
  }
})
