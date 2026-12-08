import { computed } from "vue";
import { routes } from "@/router/routes";
import { useMenu } from "@/store/menu";
import { useAuthStore } from "@/store/auth";
import { canAny } from "@/utils/permission";
import type { PermissionAction } from "@/types/menu";

const HOSPITAL_MENU_PATHS = [
  routes.App.RumahSakit,
  "/crmAdmin/companies",
  "/crmAdmin/hospital",
  "/crmAdmin/peluang",
  "/app/rumah_sakit",
];

export function canHospital(action: PermissionAction): boolean {
  if (action !== "export") {
    const user = useAuthStore().user;
    const role = String(user?.role || user?.role_code || user?.type_account || user?.tipeakun || "")
      .trim()
      .toLowerCase();
    if (role !== "superadmin" && role !== "super admin") return false;
  }
  return canAny(action, HOSPITAL_MENU_PATHS);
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
