import type { AxiosProgressEvent } from 'axios'
import { api } from '@/services/api'

/** Satu rilis APK aplikasi mobile (lihat AppReleaseController di backend). */
export interface AppRelease {
  id: string
  version: string
  build_number: number | null
  changelog: string
  file_name: string
  file_url: string
  file_size: number
  uploaded_by: string | null
  uploaded_at: string
}

export interface AppReleaseList {
  data: AppRelease[]
  latest: AppRelease | null
  /** true bila user boleh unggah/hapus rilis (admin). */
  can_manage: boolean
}

export interface AppReleasePayload {
  version: string
  build_number?: number | null
  changelog: string
  apk: File
}

export async function fetchAppReleases(): Promise<AppReleaseList> {
  const res = await api.get<AppReleaseList>('/app-release')
  return {
    data: Array.isArray(res.data?.data) ? res.data.data : [],
    latest: res.data?.latest ?? null,
    can_manage: !!res.data?.can_manage,
  }
}

export async function uploadAppRelease(
  payload: AppReleasePayload,
  onProgress?: (percent: number) => void,
): Promise<AppRelease> {
  const form = new FormData()
  form.append('version', payload.version)
  if (payload.build_number != null) form.append('build_number', String(payload.build_number))
  form.append('changelog', payload.changelog)
  form.append('apk', payload.apk)

  const res = await api.postForm<{ data: AppRelease }>('/app-release', form, {
    // APK bisa puluhan MB: jangan pakai timeout default 15 detik.
    timeout: 0,
    onUploadProgress: (e: AxiosProgressEvent) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
    },
  })
  return res.data.data
}

export async function deleteAppRelease(id: string): Promise<void> {
  await api.delete(`/app-release/${encodeURIComponent(id)}`)
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '-'
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}
