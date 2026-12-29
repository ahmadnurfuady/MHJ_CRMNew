import { routes } from '@/router/routes'
import { canAny } from '@/utils/permission'
import type { PermissionAction } from '@/types/menu'

/**
 * Izin menu Master (dbFlMenuWebcrm L1 11xx): tambah / koreksi / hapus.
 * Backend menegakkan izin yang sama; ini hanya untuk menampilkan tombol.
 */
export function canMasterJabatan(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Jabatan])
}

export function canMasterDevisi(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Devisi])
}

export function canMasterRekening(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Rekening])
}

export function canMasterCabang(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Cabang])
}

/**
 * pathfile di dbFlMenuWebcrm = /crmAdmin/master/tipemarketing (tanpa strip),
 * berbeda dari rute FE /crmAdmin/master/tipe-marketing; rute FE akan jatuh ke
 * menu induk "Master" sehingga yang dicek harus pathfile aslinya.
 */
const TIPE_MARKETING_MENU_PATH = '/crmAdmin/master/tipemarketing'

export function canMasterTipeMarketing(action: PermissionAction): boolean {
  return canAny(action, [TIPE_MARKETING_MENU_PATH])
}
