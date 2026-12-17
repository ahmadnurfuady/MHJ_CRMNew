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
  /** Verifikasi 2 langkah saat login: off | dummy | api. Lihat store/auth.ts. */
  readonly VITE_LOGIN_OTP_MODE?: string
  /** Kode OTP tetap untuk mode dummy (default 123456). */
  readonly VITE_LOGIN_OTP_DUMMY_CODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
