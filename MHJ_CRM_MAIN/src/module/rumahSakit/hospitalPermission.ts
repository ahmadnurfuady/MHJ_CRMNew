import { computed } from "vue";
import { routes } from "@/router/routes";
import { useMenu } from "@/store/menu";
import { useAuthStore } from "@/store/auth";
import { canAny, menuForAny } from "@/utils/permission";
import type { FlMenuRawItem, PermissionAction } from "@/types/menu";

const HOSPITAL_MENU_PATHS = [
  routes.App.RumahSakit,
  "/crmAdmin/companies",
  "/crmAdmin/hospital",
  "/crmAdmin/peluang",
  "/app/rumah_sakit",
];

/** Id m_cakupan_akses: 0 tidak boleh, 1 sendiri, 2 tim, 3 semua, 4 khusus superadmin. */
const CAKUPAN_SUPERADMIN = 4;

/**
 * Cakupan bawaan Faskes bila kolom cakupan_* masih NULL / tidak dikirim
 * (sama dengan CAKUPAN_DEFAULT_FASKES di backend).
 */
const CAKUPAN_DEFAULT_FASKES: Record<"tambah" | "koreksi" | "hapus", number> = {
  tambah: CAKUPAN_SUPERADMIN,
  koreksi: CAKUPAN_SUPERADMIN,
  hapus: CAKUPAN_SUPERADMIN,
};

const CAKUPAN_COLUMN: Record<"tambah" | "koreksi" | "hapus", keyof FlMenuRawItem> = {
  tambah: "cakupan_tambah",
  koreksi: "cakupan_koreksi",
  hapus: "cakupan_hapus",
};

/**
 * Superadmin = users.role 'SA' (atau 'karya' selama masa transisi), sama persis
 * dengan Controller::issuperadmin() di backend.
 */
export function isSuperadminUser(): boolean {
  const user = useAuthStore().user;
  const role = String(user?.role || user?.role_code || "")
    .trim()
    .toLowerCase();
  return ["sa", "karya", "superadmin", "super admin"].includes(role);
}

export function canHospital(action: PermissionAction): boolean {
  // Lapisan A — saklar menu (checkbox Tambah/Koreksi/Hapus/Export di Roles).
  if (!canAny(action, HOSPITAL_MENU_PATHS)) return false;
  if (action === "export") return true;

  // Lapisan B — cakupan "data siapa" dari Roles (NULL = bawaan modul).
  const raw = menuForAny(HOSPITAL_MENU_PATHS)?.[CAKUPAN_COLUMN[action]];
  const text = String(raw ?? "").trim();
  const cakupan =
    text === "" || Number.isNaN(Number(text))
      ? CAKUPAN_DEFAULT_FASKES[action]
      : Number(text);

  if (cakupan === CAKUPAN_SUPERADMIN) return isSuperadminUser();
  // 1/2/3: tombol boleh tampil; backend yang memvalidasi pemilik datanya.
  return cakupan > 0;
}

export function useHospitalPermissions() {
  const menuStore = useMenu();
  const authStore = useAuthStore();

  function permission(action: PermissionAction) {
    return computed(() => {
      void menuStore.menuState.menu;
      void authStore.user;
      return canHospital(action);
    });
  }

  return {
    canAddHospital: permission("tambah"),
    canEditHospital: permission("koreksi"),
    canDeleteHospital: permission("hapus"),
    canExportHospital: permission("export"),
  };
}
