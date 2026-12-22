import { computed } from "vue";
import { routes } from "@/router/routes";
import { useMenu } from "@/store/menu";
import { canAny } from "@/utils/permission";
import type { PermissionAction } from "@/types/menu";
import type { Contact } from "@/types/contacts";

const CONTACT_MENU_PATHS = [routes.App.Contacts, "/app/contacts"];

export function canContact(action: PermissionAction): boolean {
  return canAny(action, CONTACT_MENU_PATHS);
}

/*
 * Hak per kontak dari BE (`permissions`), dihitung dari cakupan di halaman
 * Peran & Hak Akses (sendiri / tim / semua / superadmin). `isOwnContact` hanya
 * fallback untuk response lama yang belum membawa `permissions`.
 * Saklar menu (koreksi / hapus) tetap dicek terpisah lewat useContactPermissions.
 */
function ownContactFallback(contact?: Contact): boolean {
  return contact?.isOwnContact !== false;
}

export function contactRowCanEdit(contact?: Contact): boolean {
  if (!contact) return false;
  return contact.permissions?.canEdit ?? ownContactFallback(contact);
}

export function contactRowCanDelete(contact?: Contact): boolean {
  if (!contact) return false;
  return contact.permissions?.canDelete ?? ownContactFallback(contact);
}

export function contactRowCanViewSensitive(contact?: Contact): boolean {
  if (!contact) return false;
  return contact.permissions?.canViewSensitiveData ?? ownContactFallback(contact);
}

/** Nilai kosong dari BE (null / "" / "-") = memang belum diisi, bukan disembunyikan. */
export function isEmptyContactValue(value?: string | null): boolean {
  const text = (value ?? "").trim();
  return text === "" || text === "-";
}

export function useContactPermissions() {
  const menuStore = useMenu();

  function permission(action: PermissionAction) {
    return computed(() => {
      // Permission watcher mengganti menu ini saat hak akses backend berubah.
      void menuStore.menuState.menu;
      return canContact(action);
    });
  }

  return {
    canAddContact: permission("tambah"),
    canEditContact: permission("koreksi"),
    canDeleteContact: permission("hapus"),
    canExportContact: permission("export"),
  };
}
