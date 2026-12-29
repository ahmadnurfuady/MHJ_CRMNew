import { api } from '@/services/api'
import type {
  JabatanCrudPayload,
  MasterCabangItem,
  MasterDevisiItem,
  MasterErpJenis,
  MasterRekeningItem,
  MasterJabatanItem,
  MasterTipeMarketingItem,
} from '@/types/master'

/** Membungkus respons yang mungkin array langsung atau `{ data: [...] }`. */
function asArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: T[] }).data
  }
  return []
}

export const masterDataService = {
  /**
   * GET /api/master-data/cabang — cabang sesuai hak akses user login
   * (superadmin = semua). `semua = true` untuk halaman kelola master.
   */
  async getCabang(semua = false, termasukNonaktif = false): Promise<MasterCabangItem[]> {
    const res = await api.get('/master-data/cabang', {
      params: { ...(semua ? { semua: 1 } : {}), ...(termasukNonaktif ? { termasuk_nonaktif: 1 } : {}) },
    })
    return asArray<MasterCabangItem>(res.data)
  },

  /**
   * GET /api/master-data/devisi — divisi sesuai hak akses user login
   * (superadmin = semua). `semua = true` untuk halaman kelola master.
   */
  async getDevisi(semua = false, termasukNonaktif = false): Promise<MasterDevisiItem[]> {
    const res = await api.get('/master-data/devisi', {
      params: { ...(semua ? { semua: 1 } : {}), ...(termasukNonaktif ? { termasuk_nonaktif: 1 } : {}) },
    })
    return asArray<MasterDevisiItem>(res.data)
  },

  /**
   * GET /api/master-data/rekening — rekening resmi perusahaan.
   * Default hanya aktif dengan rekening Utama di urutan pertama.
   */
  async getRekening(termasukNonaktif = false): Promise<MasterRekeningItem[]> {
    const res = await api.get('/master-data/rekening', {
      params: termasukNonaktif ? { termasuk_nonaktif: 1 } : {},
    })
    return asArray<MasterRekeningItem>(res.data)
  },

  /** PUT /api/master-data/rekening/{kode}/utama — jadikan rekening utama. */
  async setRekeningUtama(kode: string): Promise<{ msg?: string }> {
    const res = await api.put<{ msg?: string }>(`/master-data/rekening/${encodeURIComponent(kode)}/utama`)
    return res.data
  },

  /** POST /api/master-data/{jenis} — tambah master ERP (izin tambah dbFlMenuWebcrm). */
  async createMaster(jenis: MasterErpJenis, payload: Record<string, unknown>): Promise<{ msg?: string }> {
    const res = await api.post<{ msg?: string }>(`/master-data/${jenis}`, payload)
    return res.data
  },

  /** PUT /api/master-data/{jenis}/{kode} — ubah data / aktifkan kembali (aktif: true). */
  async updateMaster(
    jenis: MasterErpJenis,
    kode: string,
    payload: Record<string, unknown>
  ): Promise<{ msg?: string }> {
    const res = await api.put<{ msg?: string }>(`/master-data/${jenis}/${encodeURIComponent(kode)}`, payload)
    return res.data
  },

  /** DELETE /api/master-data/{jenis}/{kode} — nonaktifkan (bukan hapus permanen). */
  async deactivateMaster(jenis: MasterErpJenis, kode: string): Promise<{ msg?: string }> {
    const res = await api.delete<{ msg?: string }>(`/master-data/${jenis}/${encodeURIComponent(kode)}`)
    return res.data
  },

  /** GET /api/tasks/produk — barang aktif milik divisi terpilih. */
  async getProduk(divisi: string): Promise<{ value: string; label: string }[]> {
    const res = await api.get<{ produk: { value: string; label: string }[] }>('/tasks/produk', {
      params: { divisi, limit: 10000 },
    })
    return res.data.produk
  },

  /** GET /api/master-data/tipe — seluruh tipe marketing. */
  async getTipeMarketing(termasukNonaktif = false): Promise<MasterTipeMarketingItem[]> {
    const res = await api.get('/master-data/tipe', termasukNonaktif ? { params: { termasuk_nonaktif: 1 } } : undefined)
    return asArray<MasterTipeMarketingItem>(res.data)
  },

  /** GET /api/master-data/jabatan — seluruh master jabatan. */
  async getJabatan(): Promise<MasterJabatanItem[]> {
    const res = await api.get('/master-data/jabatan')
    return asArray<MasterJabatanItem>(res.data)
  },

  /** POST /api/master-data/jabatan — jalankan sp_jabatan_crud (insert/update/delete). */
  async crudJabatan(payload: JabatanCrudPayload): Promise<{ msg?: string }> {
    const body: JabatanCrudPayload = {
      action: payload.action,
      choice: payload.action,
      id: payload.id ?? null,
      nama_jabatan: payload.nama_jabatan,
      keterangan: payload.keterangan ?? null,
      parent_id: payload.parent_id ?? null,
    }
    const res = await api.post<{ msg?: string }>('/master-data/jabatan', body)
    return res.data
  },

  createJabatan(nama_jabatan: string, keterangan?: string | null, parent_id?: number | null) {
    return this.crudJabatan({
      action: 'i',
      nama_jabatan,
      keterangan: keterangan ?? null,
      parent_id: parent_id ?? null,
    })
  },

  updateJabatan(id: number, nama_jabatan: string, keterangan?: string | null, parent_id?: number | null) {
    return this.crudJabatan({
      action: 'u',
      id,
      nama_jabatan,
      keterangan: keterangan ?? null,
      parent_id: parent_id ?? null,
    })
  },

  deleteJabatan(id: number) {
    return this.crudJabatan({ action: 'd', id })
  },
}
