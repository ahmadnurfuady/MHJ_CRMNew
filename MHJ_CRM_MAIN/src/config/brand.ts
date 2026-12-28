/**
 * Branding per klien (white-label). Nilai dari file env saat build:
 *   MHJ : npm run build              (pakai .env)
 *   IDM : npm run build -- --mode idm (pakai .env.idm)
 * Default = MHJ supaya build lama tetap sama.
 */
const env = import.meta.env

export const brand = {
  /** Nama aplikasi, mis. "MHJ CRM" */
  appName: env.VITE_APP_NAME || 'MHJ CRM',
  /** Nama pendek perusahaan, mis. "MHJ" */
  shortName: env.VITE_BRAND_SHORT || 'MHJ',
  /** Nama perusahaan lengkap */
  companyName: env.VITE_COMPANY_NAME || 'PT. Mulya Husada Jaya',
  /** Folder logo di public/images/, mis. "logo" (MHJ) atau "brand/idm" */
  logoDir: env.VITE_BRAND_LOGO_DIR || 'logo',

  // ---- Tema ----
  primaryColor: env.VITE_BRAND_PRIMARY || '#18A6E4',
  secondaryColor: env.VITE_BRAND_SECONDARY || '#032A4E',
  fontFamily: env.VITE_BRAND_FONT || 'Montserrat',
  /** Token opsional; kosong = pakai nilai bawaan di style.scss */
  borderColor: env.VITE_BRAND_BORDER || '',
  textMutedColor: env.VITE_BRAND_TEXT_MUTED || '',
  backgroundColor: env.VITE_BRAND_BACKGROUND || '',
  buttonRadius: env.VITE_BRAND_BUTTON_RADIUS || '',
  cardRadius: env.VITE_BRAND_CARD_RADIUS || '',
}

export const appTitle = `${brand.appName} - ${brand.companyName}`

/** CSS tambahan untuk token tema yang diisi di env. */
export function brandTokenCss(): string {
  const v: string[] = []
  if (brand.borderColor) v.push(`--border-subtle: ${brand.borderColor};`, `--border-color: ${brand.borderColor};`, `--chart-border: ${brand.borderColor};`)
  if (brand.textMutedColor) v.push(`--text-muted: ${brand.textMutedColor};`)
  if (brand.backgroundColor) v.push(`--bg-card: ${brand.backgroundColor};`)
  if (brand.buttonRadius) v.push(`--radius-button: ${brand.buttonRadius}px;`)
  if (brand.cardRadius) v.push(`--radius-card: ${brand.cardRadius}px;`)
  return v.join('\n            ')
}
