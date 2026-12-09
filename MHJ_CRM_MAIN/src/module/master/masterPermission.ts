import { routes } from '@/router/routes'
import { canAny } from '@/utils/permission'
import type { PermissionAction } from '@/types/menu'

/** Izin CRUD untuk menu Master Jabatan. */
export function canMasterJabatan(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Jabatan])
}

/** Izin untuk menu Master Devisi (dbFlMenuWebcrm L1 1103); saat ini hanya 'koreksi' yang dipakai. */
export function canMasterDevisi(action: PermissionAction): boolean {
  return canAny(action, [routes.Master.Devisi])
}
