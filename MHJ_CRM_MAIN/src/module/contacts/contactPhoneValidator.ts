export function contactPhoneError(value: string, required = false): string {
  const phone = value.trim();
  if (!phone) return required ? "Nomor HP wajib diisi." : "";
  if (!/^\d+$/.test(phone)) return "Nomor telepon hanya boleh berisi angka.";
  if (phone.length < 8) return "Nomor telepon minimal 8 digit.";
  return "";
}
