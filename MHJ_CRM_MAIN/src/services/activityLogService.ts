import { api } from '@/services/api'

/** Entity yang didukung backend (whitelist di ActivityLogController). */
export type ActivityLogEntity = 'contacts' | 'companies' | 'm_projects' | 'tasks' | 'master_information_cards'

/** Action tersimpan di DB bisa single-letter (web lama) atau full-word (APK). */
export type ActivityLogRawAction = string

/** Action yang sudah dinormalkan untuk pemakaian FE. */
export type NormalizedAction =
  | 'i'
  | 'u'
  | 'd'
  | 'r'
  | 'pic'
  | 'kunjungan'
  | 'tugas'
  | 'kontak'
  | 'peluang'
  | 'faskes'
  | 'other'

export interface ActivityLogRow {
  id: number
  user_id: number | null
  user_name: string | null
  action: ActivityLogRawAction
  entity_name: string
  entity_id: number
  /** JSON string berisi `{ before: ..., after: ... }` dari controller CRUD. */
  details: string | null
  frmdvc: string | null
  created_at: string
  /** Kolom tampilan seragam dari backend (ActivityLogController@index). */
  Title?: string | null
  BadgeColor?: BadgeColor | string | null
  Tanggal?: string | null
}

/** Warna badge dari backend. */
export type BadgeColor = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'secondary'

interface ActivityLogResponse {
  data: ActivityLogRow[]
  total: number
}

/**
 * Normalisasi nilai `action` dari berbagai konvensi (web single-letter vs APK
 * full-word) menjadi satu representasi.
 */
export function normalizeAction(action: string | null | undefined): NormalizedAction {
  const value = (action || '').toString().trim().toLowerCase()
  if (!value) return 'other'
  if (value === 'i' || value.startsWith('ins') || value.startsWith('crea') || value.startsWith('add')) return 'i'
  if (value === 'u' || value.startsWith('upd') || value.startsWith('edit') || value.startsWith('chg')) return 'u'
  if (value === 'd' || value.startsWith('del') || value.startsWith('rem')) return 'd'
  if (value === 'r' || value.startsWith('rea') || value.startsWith('view')) return 'r'
  return 'other'
}

/**
 * GET /api/activity-logs — timeline aktivitas untuk entity tertentu.
 * `limit` default 50, maksimum 200 (dibatasi di BE).
 */
export async function fetchActivityLogs(
  entity: ActivityLogEntity,
  entityId: number,
  limit = 50,
): Promise<ActivityLogRow[]> {
  const response = await api.getbydata<ActivityLogResponse>('/activity-logs', {
    entity_name: entity,
    entity_id: entityId,
    limit,
  })
  return response.data?.data ?? []
}

export interface ActivityLogDetails {
  before?: Record<string, unknown> | Record<string, unknown>[] | null
  after?: Record<string, unknown> | null
}

/** Parse kolom `details` yang berupa JSON string menjadi objek. */
export function parseActivityDetails(details: string | null): ActivityLogDetails {
  if (!details) return {}
  try {
    const parsed = JSON.parse(details) as unknown
    if (parsed && typeof parsed === 'object') return parsed as ActivityLogDetails
    return {}
  } catch {
    return {}
  }
}

// ---------------------------------------------------------------------------
// Timeline item (hanya dari tabel activity_logs).
// ---------------------------------------------------------------------------

export type TimelineItemKind = 'activity'

export interface TimelineItem {
  /** Composite key sejajar dengan baris activity_logs. */
  key: string
  kind: TimelineItemKind
  type: NormalizedAction
  title: string
  subtitle?: string
  authorName: string
  createdAt: string
  source: 'APK' | 'WEB' | null
  /** Kolom backend: tanggal (Y-m-d), warna badge, perangkat asal (frmdvc). */
  tanggal: string
  badgeColor: BadgeColor
  frmdvc: string | null
}

/** Judul manusiawi berdasarkan entity + action untuk entri activity_logs. */
function buildActivityTitle(entity: ActivityLogEntity, action: NormalizedAction, details: ActivityLogDetails): string {
  const after = (details.after && typeof details.after === 'object' ? details.after : {}) as Record<string, unknown>
  const name = pickName(entity, after)

  const base: Record<ActivityLogEntity, { i: string; u: string; d: string; r: string }> = {
    contacts: {
      i: 'Kontak Didaftarkan di SiapCRM',
      u: 'Kontak Diperbarui',
      d: 'Kontak Dihapus',
      r: 'Kontak Dibuka',
    },
    companies: {
      i: 'Faskes Didaftarkan di SiapCRM',
      u: 'Data Faskes Diperbarui',
      d: 'Faskes Dihapus',
      r: 'Faskes Dibuka',
    },
    m_projects: {
      i: name ? `Peluang Proyek: ${name}` : 'Peluang Baru Dibuat',
      u: 'Peluang Diperbarui',
      d: 'Peluang Dihapus',
      r: 'Peluang Dibuka',
    },
    tasks: {
      i: name ? `Tugas Dibuat: ${name}` : 'Tugas Baru Dibuat',
      u: 'Tugas Diperbarui',
      d: 'Tugas Dihapus',
      r: 'Tugas Dibuka',
    },
    master_information_cards: {
      i: name ? `Kartu Informasi: ${name}` : 'Kartu Informasi Dibuat',
      u: 'Kartu Informasi Diperbarui',
      d: 'Kartu Informasi Dihapus',
      r: 'Kartu Informasi Dibuka',
    },
  }
  const bucket = base[entity]
  if (!bucket) return 'Aktivitas tercatat'
  // 'pic' & 'kunjungan' ditangani khusus di activityToTimelineItem (tidak pernah
  // sampai sini), tapi tetap di-guard agar tipe `action` menyempit ke i|u|d|r
  // untuk indexing bucket.
  // Hanya i/u/d/r yang punya judul di bucket; tipe lain (kunjungan/kontak/peluang/
  // faskes/tugas/pic/other) ditangani di cabang khusus activityToTimelineItem.
  if (action !== 'i' && action !== 'u' && action !== 'd' && action !== 'r') return 'Aktivitas tercatat'
  return bucket[action] ?? 'Aktivitas tercatat'
}

/** Field "nama" per entity untuk ditempel ke judul. */
function pickName(entity: ActivityLogEntity, after: Record<string, unknown>): string {
  const candidate = (() => {
    switch (entity) {
      case 'contacts':
        return [after.first_name, after.last_name].filter(Boolean).join(' ')
      case 'companies':
        return after.company_name
      case 'm_projects':
        return after.projects_name
      case 'tasks':
        return after.task_subject || after.task_name
      case 'master_information_cards':
        return after.name || after.title
    }
  })()
  return typeof candidate === 'string' ? candidate.trim() : ''
}

/** Ambil badge sumber (APK/WEB) secara normal. */
function normalizeSource(frmdvc: string | null | undefined): 'APK' | 'WEB' | null {
  if (!frmdvc) return null
  const value = frmdvc.toString().trim().toUpperCase()
  if (value === 'APK' || value === 'MOBILE' || value === 'ANDROID' || value === 'IOS') return 'APK'
  if (value === 'WEB') return 'WEB'
  return null
}

const BADGE_COLORS: BadgeColor[] = ['success', 'warning', 'danger', 'info', 'primary', 'secondary']

/** Fallback warna badge (bila backend lama belum mengirim BadgeColor). */
function badgeFromType(type: NormalizedAction): BadgeColor {
  switch (type) {
    case 'i':
    case 'kontak':
    case 'peluang':
      return 'success'
    case 'u':
    case 'faskes':
      return 'warning'
    case 'd':
      return 'danger'
    case 'pic':
      return 'info'
    case 'kunjungan':
    case 'tugas':
      return 'primary'
    default:
      return 'secondary'
  }
}

/**
 * Baris activity_logs → item timeline. Title, BadgeColor, Tanggal, user_name
 * dan frmdvc diambil langsung dari backend; logika lokal hanya fallback.
 */
export function activityToTimelineItem(entity: ActivityLogEntity, row: ActivityLogRow): TimelineItem {
  const base = buildTimelineItem(entity, row)
  const title = (row.Title || '').toString().trim()
  const badge = (row.BadgeColor || '').toString().trim().toLowerCase() as BadgeColor
  return {
    ...base,
    title: title || base.title,
    authorName: row.user_name || base.authorName,
    tanggal: (row.Tanggal || '').toString() || (row.created_at || '').toString().slice(0, 10),
    badgeColor: BADGE_COLORS.includes(badge) ? badge : badgeFromType(base.type),
    frmdvc: row.frmdvc ? row.frmdvc.toString().trim() : null,
  }
}

type BaseTimelineItem = Omit<TimelineItem, 'tanggal' | 'badgeColor' | 'frmdvc'>

function buildTimelineItem(entity: ActivityLogEntity, row: ActivityLogRow): BaseTimelineItem {
  // Aktivitas sintetik "Didaftarkan sebagai PIC Peluang": action 'pic_peluang'
  // dengan details { project_id, project_name } (bukan struktur before/after).
  // Dibedakan di sini supaya judulnya memakai nama peluang, bukan "Aktivitas
  // tercatat". Row ini tidak punya id activity_logs, jadi key-nya komposit.
  if ((row.action || '').toString().trim().toLowerCase() === 'pic_peluang') {
    const info = parseActivityDetails(row.details) as unknown as Record<string, unknown>
    const projectName = typeof info.project_name === 'string' ? info.project_name.trim() : ''
    const projectId = info.project_id
    return {
      key: row.id != null ? `a-${row.id}` : `pic-${row.entity_id}-${String(projectId ?? '')}-${row.created_at}`,
      kind: 'activity',
      type: 'pic',
      title: projectName ? `Didaftarkan sebagai PIC Peluang: ${projectName}` : 'Didaftarkan sebagai PIC Peluang',
      authorName: row.user_name || 'Pengguna sistem',
      createdAt: row.created_at,
      source: normalizeSource(row.frmdvc),
    }
  }

  // Aktivitas sintetik "Kunjungan" (entity faskes): action 'kunjungan' dengan
  // details { task_id, task_name }. Dibedakan di sini supaya judulnya memakai
  // nama tugas, bukan "Aktivitas tercatat". Row ini tidak punya id activity_logs.
  if ((row.action || '').toString().trim().toLowerCase() === 'kunjungan') {
    const info = parseActivityDetails(row.details) as unknown as Record<string, unknown>
    const taskName = typeof info.task_name === 'string' ? info.task_name.trim() : ''
    const taskId = info.task_id
    return {
      // Baris kunjungan selalu sintetik (tanpa id activity_logs). Di jalur detail
      // faskes, id null dinormalkan jadi 0, jadi key WAJIB komposit (task_id +
      // waktu) supaya tidak bentrok antar-kunjungan ("a-0").
      key: `visit-${row.entity_id}-${String(taskId ?? '')}-${row.created_at}`,
      kind: 'activity',
      type: 'kunjungan',
      title: taskName ? `Kunjungan: ${taskName}` : 'Kunjungan ke Faskes',
      authorName: row.user_name || 'Pengguna sistem',
      createdAt: row.created_at,
      source: normalizeSource(row.frmdvc),
    }
  }

  // Aktivitas KONTAK pada timeline faskes: action 'kontak' dengan details
  // { contact_id, contact_name, mode: 'add'|'update' } (diturunkan CompanyController
  // dari activity_logs kontak milik faskes). Judul bedakan tambah vs update.
  if ((row.action || '').toString().trim().toLowerCase() === 'kontak') {
    const info = parseActivityDetails(row.details) as unknown as Record<string, unknown>
    const name = typeof info.contact_name === 'string' ? info.contact_name.trim() : ''
    const isUpdate = info.mode === 'update'
    return {
      key: row.id != null ? `a-${row.id}` : `kontak-${row.entity_id}-${String(info.contact_id ?? '')}-${row.created_at}`,
      kind: 'activity',
      type: 'kontak',
      title: name
        ? (isUpdate ? `Kontak diperbarui: ${name}` : `Kontak ditambahkan: ${name}`)
        : (isUpdate ? 'Kontak diperbarui' : 'Kontak ditambahkan'),
      authorName: row.user_name || 'Pengguna sistem',
      createdAt: row.created_at,
      source: normalizeSource(row.frmdvc),
    }
  }

  // Aktivitas PELUANG pada timeline faskes: action 'peluang' dengan details
  // { project_id, project_name, mode }. Judul bedakan tambah vs update.
  if ((row.action || '').toString().trim().toLowerCase() === 'peluang') {
    const info = parseActivityDetails(row.details) as unknown as Record<string, unknown>
    const name = typeof info.project_name === 'string' ? info.project_name.trim() : ''
    const isUpdate = info.mode === 'update'
    return {
      key: row.id != null ? `a-${row.id}` : `peluang-${row.entity_id}-${String(info.project_id ?? '')}-${row.created_at}`,
      kind: 'activity',
      type: 'peluang',
      title: name
        ? (isUpdate ? `Peluang diperbarui: ${name}` : `Peluang ditambahkan: ${name}`)
        : (isUpdate ? 'Peluang diperbarui' : 'Peluang ditambahkan'),
      authorName: row.user_name || 'Pengguna sistem',
      createdAt: row.created_at,
      source: normalizeSource(row.frmdvc),
    }
  }

  // Aktivitas peluang yang BERASAL dari tugas: TaskController menulis baris
  // entity 'm_projects' dengan details.after.activity_source='task' saat tugas
  // terkait peluang. Dibedakan di sini supaya judulnya "Tugas: [nama tugas]"
  // dengan ikon & warna khusus, bukan "Peluang Diperbarui" generik.
  if (entity === 'm_projects') {
    const info = parseActivityDetails(row.details)
    const after = (info.after && typeof info.after === 'object' ? info.after : {}) as Record<string, unknown>
    if (after.activity_source === 'task') {
      const taskName = typeof after.task_name === 'string' ? after.task_name.trim() : ''
      return {
        key: `a-${row.id}`,
        kind: 'activity',
        type: 'tugas',
        title: taskName ? `Tugas: ${taskName}` : 'Tugas terkait peluang',
        authorName: row.user_name || 'Pengguna sistem',
        createdAt: row.created_at,
        source: normalizeSource(row.frmdvc),
      }
    }
  }

  const action = normalizeAction(row.action)
  const details = parseActivityDetails(row.details)
  // Create/update Faskes di timeline faskes → tipe 'faskes' agar ikonnya khusus
  // (gedung rumah sakit), beda dari kontak/peluang/kunjungan di timeline yang sama.
  const resolvedType: NormalizedAction =
    entity === 'companies' && (action === 'i' || action === 'u' || action === 'd') ? 'faskes' : action
  return {
    key: `a-${row.id}`,
    kind: 'activity',
    type: resolvedType,
    title: buildActivityTitle(entity, action, details),
    authorName: row.user_name || 'Pengguna sistem',
    createdAt: row.created_at,
    source: normalizeSource(row.frmdvc),
  }
}

/**
 * Timeline aktivitas detail entity: cukup dari /api/activity-logs. Endpoint
 * /api/history (dbvnotes) dan /api/activity-logs/related tidak lagi dipakai di
 * sini karena notes & related items sudah tercatat di activity_logs.
 */
export async function fetchUnifiedTimeline(
  entity: ActivityLogEntity,
  entityId: number,
  limit = 100,
): Promise<TimelineItem[]> {
  const activities = await fetchActivityLogs(entity, entityId, limit)
  const items = activities.map((row) => activityToTimelineItem(entity, row))
  items.sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime() || 0
    const timeB = new Date(b.createdAt).getTime() || 0
    return timeB - timeA
  })
  return items
}

// ---------------------------------------------------------------------------
// Helpers tampilan.
// ---------------------------------------------------------------------------

export function timelineIcon(type: TimelineItem['type']): string {
  switch (type) {
    case 'i':
      return 'user-plus'
    case 'u':
      return 'edit-3'
    case 'd':
      return 'trash-2'
    case 'r':
      return 'eye'
    case 'pic':
      return 'briefcase'
    case 'kunjungan':
      return 'map-point'
    case 'tugas':
      return 'check-square'
    case 'kontak':
      return 'user'
    case 'peluang':
      return 'chart-2'
    case 'faskes':
      return 'hospital'
    default:
      return 'document-text'
  }
}

export function timelineTone(type: TimelineItem['type']): 'success' | 'warning' | 'danger' | 'info' | 'muted' {
  switch (type) {
    case 'i':
      return 'success'
    case 'u':
      return 'warning'
    case 'd':
      return 'danger'
    case 'r':
      return 'muted'
    case 'pic':
      return 'info'
    case 'kunjungan':
      return 'success'
    case 'tugas':
      return 'info'
    case 'kontak':
      return 'info'
    case 'peluang':
      return 'info'
    case 'faskes':
      return 'muted'
    default:
      return 'muted'
  }
}

/** Format relatif "Baru saja", "5 menit lalu", "2 jam lalu", "3 hari lalu". */
export function timeAgo(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  const ts = date.getTime()
  if (!Number.isFinite(ts)) return ''
  const diffMs = Date.now() - ts
  if (diffMs < 0) return 'Baru saja'
  const sec = Math.floor(diffMs / 1000)
  if (sec < 45) return 'Baru saja'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} menit lalu`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} jam lalu`
  const day = Math.floor(hour / 24)
  if (day < 30) return `${day} hari lalu`
  const month = Math.floor(day / 30)
  if (month < 12) return `${month} bulan lalu`
  const year = Math.floor(day / 365)
  return `${year} tahun lalu`
}

export function formatTimelineDate(value: string): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
