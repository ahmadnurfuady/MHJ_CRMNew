/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_APP_API_URL?: string
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string
  readonly VITE_FIREBASE_VAPID_KEY?: string
  readonly VITE_FCM_TOKEN_ENDPOINT?: string
  // White-label (lihat src/config/brand.ts)
  readonly VITE_APP_NAME?: string
  readonly VITE_BRAND_SHORT?: string
  readonly VITE_COMPANY_NAME?: string
  readonly VITE_BRAND_LOGO_DIR?: string
  readonly VITE_BRAND_PRIMARY?: string
  readonly VITE_BRAND_SECONDARY?: string
  readonly VITE_BRAND_FONT?: string
  readonly VITE_BRAND_BORDER?: string
  readonly VITE_BRAND_TEXT_MUTED?: string
  readonly VITE_BRAND_BACKGROUND?: string
  readonly VITE_BRAND_BUTTON_RADIUS?: string
  readonly VITE_BRAND_CARD_RADIUS?: string
  readonly VITE_BANK_NAME?: string
  readonly VITE_BANK_ACCOUNT_NUMBER?: string
  readonly VITE_BANK_ACCOUNT_NAME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
