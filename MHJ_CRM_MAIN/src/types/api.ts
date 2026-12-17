/** Parameter query untuk endpoint list yang mendukung pagination dan pencarian. */
export interface ListParams {
  page?: number
  per_page?: number
  search?: string
  /** Filter cabang (dbCabang.KodeCabang). '' = semua cabang; undefined = default cabang user. */
  kode_cabang?: string
  installed_base?: string
  visit_urgency?: string
  grading?: string
  /** CSV KodeTipeMarketing (opsi tipe_marketing di /company/filters) */
  tipe_marketing?: string
  /** CSV m_JenisRS.Nama (opsi jenis_rs di /company/filters) */
  jenis_rs?: string
  tipe_rs?: string
  penyelenggara?: string
  provinsi?: string
  kota?: string
  /** has | none | many */
  status_peluang?: string
  /** name_asc | name_desc | opportunity_desc | ... (lihat /company/filters) */
  sort?: string
}

/** Status pagination yang dipakai store. */
export interface Pagination {
  page: number
  perPage: number
  total: number
  lastPage: number
}

/** Bentuk state async yang sama untuk semua store API. */
export interface ApiListState<T> {
  items: T[]
  selectedItem: T | null
  loading: boolean
  submitting: boolean
  error: string | null
  pagination: Pagination
}
