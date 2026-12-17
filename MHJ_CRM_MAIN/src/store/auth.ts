import { defineStore } from 'pinia'
import { api } from '@/services/api'
import { useMenu } from '@/store/menu'
import { useLayout } from '@/store/layout'
import { stopPermissionWatcher } from '@/services/permissionWatcher'
import { useNotificationStore } from '@/store/notification'
import { isAxiosError } from 'axios'
import { getUserErrorMessage } from '@/utils/errorParser'

// ── Tipe data sesuai kontrak API backend ──────────────────────────────────────
export interface AuthUser {
  id: string | number
  name: string
  email: string
  role?: string
  role_code?: string
  type_account?: string
  tipeakun?: string
  /** Comma-separated KodeCabang semua cabang user (urut assign). Contoh: "12,01,00". */
  branch_id?: string
  /** Array KodeCabang semua cabang user, urut assign di form user list. */
  branch_ids?: string[]
  branch_name?: string
  /** Comma-separated KodeDevisi semua divisi user. */
  division_id?: string
  division_ids?: string[]
  division_name?: string
  phone_number?: string
  firstname?: string
  lastname?: string
  no_handphone?: string
  created_at?: string
  updated_at?: string
}

export interface MenuUserItem {
  ID: number
  USERID: string
  MENUID: string
  MENUNAME: string
  HASACCESS: number
}

// ── Verifikasi 2 langkah (password + OTP) ─────────────────────────────────────
// Mode diatur lewat VITE_LOGIN_OTP_MODE:
//   off   → login biasa, token langsung disimpan.
//   dummy → BE belum mendukung OTP. FE tetap memanggil POST /login, tetapi token
//           ditahan di memori dan baru disimpan setelah user memasukkan kode dummy.
//   api   → kontrak BE yang diharapkan (tinggal diimplementasikan di BE):
//           1. POST /login {email,password}
//              → 200 { otp_required: true, challenge_token, otp_destination?, otp_expires_in?, message? }
//              (TANPA access_token; OTP dikirim ke email/WA user)
//           2. POST /auth/login/verify-otp {challenge_token, otp}
//              → respons sama seperti login biasa (access_token, refresh_token, user)
//           3. POST /auth/login/resend-otp {challenge_token}
//              → 200 { message?, challenge_token?, otp_expires_in? }
// Apa pun modenya, bila BE membalas `otp_required: true` FE otomatis memakai alur api.
export type LoginOtpMode = 'off' | 'dummy' | 'api'

function resolveLoginOtpMode(): LoginOtpMode {
  const raw = String(import.meta.env.VITE_LOGIN_OTP_MODE ?? '').trim().toLowerCase()
  return raw === 'dummy' || raw === 'api' ? raw : 'off'
}

export const LOGIN_OTP_MODE: LoginOtpMode = resolveLoginOtpMode()
export const LOGIN_OTP_LENGTH = 6
const DUMMY_LOGIN_OTP =
  String(import.meta.env.VITE_LOGIN_OTP_DUMMY_CODE ?? '').trim() || '123456'
const DEFAULT_LOGIN_OTP_TTL_SECONDS = 300

export interface PendingLoginOtp {
  source: 'dummy' | 'api'
  identifier: string
  /** Tujuan pengiriman OTP yang sudah disamarkan BE, mis. "an***@mail.com". */
  destination: string | null
  expiresAt: number
  /** Mode api: token tantangan dari BE. */
  challengeToken?: string
  /** Mode dummy: respons login asli yang ditahan sampai OTP benar. Hanya di memori. */
  heldSession?: AuthResponseData
  /** Kode yang berlaku di mode dummy, untuk ditampilkan sebagai petunjuk uji. */
  dummyCode?: string
}

export interface LoginResult extends AuthActionResult {
  otpRequired?: boolean
}

interface AuthState {
  user: AuthUser | null
  token: string | null
  menuuser: MenuUserItem[]
  loading: boolean
  error: string | null
  /** Login yang sudah lolos password tetapi belum lolos OTP. Sengaja tidak disimpan ke localStorage. */
  pendingLoginOtp: PendingLoginOtp | null
}

export interface ResetPasswordPayload {
  email: string
  otp: string
  password: string
  password_confirmation: string
}

export interface AuthActionResult {
  success: boolean
  message: string
}

interface AuthResponseData {
  token?: string
  access_token?: string
  accessToken?: string
  jwt?: string
  refresh_token?: string
  token_type?: string
  expires_in?: number
  status?: string
  user?: AuthUser
  success?: boolean
  message?: string | string[]
  msg?: string | string[]
  error?: string
  otp_required?: boolean | number | string
  requires_otp?: boolean | number | string
  challenge_token?: string
  otp_token?: string
  otp_destination?: string
  otp_expires_in?: number
}

function isTruthyFlag(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true'
}

function isOtpChallenge(data: AuthResponseData): boolean {
  return isTruthyFlag(data.otp_required) || isTruthyFlag(data.requires_otp)
}

function resolveChallengeToken(data: AuthResponseData): string | undefined {
  const candidate = data.challenge_token ?? data.otp_token
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : undefined
}

function computeOtpExpiry(seconds?: number): number {
  const ttl = typeof seconds === 'number' && seconds > 0 ? seconds : DEFAULT_LOGIN_OTP_TTL_SECONDS
  return Date.now() + ttl * 1000
}

function pickMessage(data: AuthResponseData): string | undefined {
  const raw = data.message ?? data.msg
  const text = Array.isArray(raw) ? raw.join(' ') : raw
  return typeof text === 'string' && text.trim() ? text : undefined
}

function normalizeAuthResponse(payload: unknown): AuthResponseData {
  let value = payload

  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return {}
    }
  }

  if (!value || typeof value !== 'object') return {}

  const root = value as Record<string, unknown>
  const nested = root.data ?? root.result
  if (
    !root.access_token &&
    !root.accessToken &&
    !root.token &&
    !root.jwt &&
    nested &&
    typeof nested === 'object'
  ) {
    return normalizeAuthResponse(nested)
  }

  return root as unknown as AuthResponseData
}

function resolveAccessToken(data: AuthResponseData): string | null {
  const candidate = data.access_token ?? data.accessToken ?? data.token ?? data.jwt
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null
}

function extractErrorMessage(
  err: unknown,
  fallback: string,
  notFoundMessage = 'Fitur lupa password belum tersedia di server. Silakan hubungi administrator.'
): string {
  const response = isAxiosError<AuthResponseData>(err) ? err.response : undefined
  if (!response) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.'
  }
  if (response.status === 429) {
    return 'Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.'
  }
  if (response.status === 404) {
    return notFoundMessage
  }
  return getUserErrorMessage(err, fallback)
}

function safeParse<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || '') ?? fallback
  } catch {
    return fallback
  }
}

// ── Store Pinia ───────────────────────────────────────────────────────────────
export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    user: safeParse<AuthUser | null>('user', null),
    token: localStorage.getItem('token') || null,
    menuuser: safeParse<MenuUserItem[]>('menuuser', []),
    loading: false,
    error: null,
    pendingLoginOtp: null
  }),

  getters: {
    isAuthenticated: (state) => !!state.token
  },

  actions: {
    /**
     * Memuat ulang sidebar sesuai hak akses user aktif.
     * Backend mencocokkan `username` ke kolom `name` pada tabel users,
     * sehingga email hanya dipakai sebagai cadangan.
     */
    async syncSidebarMenu() {
      try {
        const username = this.user?.name || this.user?.email || undefined
        await useMenu().loadUserMenu(username)
      } catch (e) {
        console.warn('Gagal menyinkronkan menu sidebar:', e)
      }
    },

    /** Memulihkan sesi saat aplikasi dibuka ulang selama token masih tersimpan. */
    async initSession() {
      if (!this.token) return
      await this.syncSidebarMenu()
    },

    /**
     * Menyimpan sesi hasil login (token, refresh token, user) lalu memuat menu.
     * Dipanggil setelah semua langkah verifikasi selesai.
     */
    commitSession(data: AuthResponseData, identifier: string): boolean {
      const token = resolveAccessToken(data)
      if (!token) return false

      // Preferensi tampilan dari sesi sebelumnya tidak dibawa ke akun yang baru login.
      useLayout().resetAppearance()
      this.token = token
      this.user = data.user || null
      this.menuuser = []
      this.pendingLoginOtp = null
      localStorage.setItem('token', token)
      if (data.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token)
      } else {
        localStorage.removeItem('refresh_token')
      }
      if (data.user) {
        localStorage.setItem('user', JSON.stringify(data.user))
      } else {
        localStorage.removeItem('user')
      }
      localStorage.removeItem('menuuser')
      localStorage.removeItem('raw_user_menus')
      // Header Authorization ditambahkan otomatis oleh wrapper API dari localStorage.

      // Ambil menu dinamis web dari backend secara non-blocking di background
      const fallbackUsername = this.user?.name || this.user?.email || identifier
      useMenu()
        .loadUserMenu(fallbackUsername)
        .catch((err) => {
          console.warn('Gagal memuat menu dinamis di background:', err)
        })
      return true
    },

    /**
     * Langkah 1 login via POST /api/login.
     * Field `email` bisa berisi email ataupun username (backend otomatis mendeteksi).
     * Bila verifikasi OTP diperlukan, hasilnya `otpRequired: true` dan sesi BELUM disimpan;
     * lanjutkan dengan verifyLoginOtp().
     */
    async login(credentials: { email: string; password: string }): Promise<LoginResult> {
      this.loading = true
      this.error = null
      this.pendingLoginOtp = null
      try {
        const response = await api.post<AuthResponseData>('/login', credentials)
        const data = normalizeAuthResponse(response.data)

        // BE sudah mendukung OTP: password benar, token baru keluar setelah OTP.
        if (isOtpChallenge(data)) {
          const challengeToken = resolveChallengeToken(data)
          if (!challengeToken) {
            return {
              success: false,
              message: 'Server meminta verifikasi OTP, tetapi token verifikasi tidak ditemukan pada respons.',
            }
          }
          this.pendingLoginOtp = {
            source: 'api',
            identifier: credentials.email,
            destination: data.otp_destination || null,
            expiresAt: computeOtpExpiry(data.otp_expires_in),
            challengeToken,
          }
          return {
            success: true,
            otpRequired: true,
            message: pickMessage(data) || 'Kode OTP telah dikirim. Silakan cek pesan Anda.',
          }
        }

        if (!resolveAccessToken(data)) {
          return {
            success: false,
            message: 'Login berhasil diterima server, tetapi token akses tidak ditemukan pada respons.',
          }
        }

        // BE belum mendukung OTP → simulasikan di FE; token ditahan di memori.
        if (LOGIN_OTP_MODE === 'dummy') {
          this.pendingLoginOtp = {
            source: 'dummy',
            identifier: credentials.email,
            destination: data.user?.email || credentials.email,
            expiresAt: computeOtpExpiry(),
            heldSession: data,
            dummyCode: DUMMY_LOGIN_OTP,
          }
          return { success: true, otpRequired: true, message: 'Masukkan kode OTP untuk melanjutkan.' }
        }

        // Mode off, atau mode api tetapi BE tidak meminta OTP untuk akun ini.
        this.commitSession(data, credentials.email)
        return { success: true, message: pickMessage(data) || 'Login Berhasil' }
      } catch (err: unknown) {
        const status = isAxiosError(err) ? err.response?.status : undefined
        const errorMsg = status === 401
          ? 'Email/username atau kata sandi salah. Silakan periksa kembali.'
          : getUserErrorMessage(err, 'Login gagal. Periksa koneksi Anda lalu coba lagi.')

        this.error = errorMsg
        return { success: false, message: errorMsg }
      } finally {
        this.loading = false
      }
    },

    /** Langkah 2 login: cocokkan kode OTP lalu simpan sesi. */
    async verifyLoginOtp(otp: string): Promise<AuthActionResult> {
      const pending = this.pendingLoginOtp
      if (!pending) {
        return { success: false, message: 'Sesi verifikasi tidak ditemukan. Silakan login ulang.' }
      }
      if (Date.now() > pending.expiresAt) {
        return { success: false, message: 'Kode OTP sudah kedaluwarsa. Kirim ulang kode lalu coba lagi.' }
      }

      this.loading = true
      try {
        if (pending.source === 'dummy') {
          if (otp !== pending.dummyCode || !pending.heldSession) {
            return { success: false, message: 'Kode OTP salah. Silakan periksa kembali.' }
          }
          this.commitSession(pending.heldSession, pending.identifier)
          return { success: true, message: 'Login Berhasil' }
        }

        const response = await api.post<AuthResponseData>('/auth/login/verify-otp', {
          challenge_token: pending.challengeToken,
          otp,
        })
        const data = normalizeAuthResponse(response.data)
        if (!this.commitSession(data, pending.identifier)) {
          return {
            success: false,
            message: 'Kode OTP diterima server, tetapi token akses tidak ditemukan pada respons.',
          }
        }
        return { success: true, message: pickMessage(data) || 'Login Berhasil' }
      } catch (err: unknown) {
        const status = isAxiosError(err) ? err.response?.status : undefined
        const message =
          status === 401 || status === 422
            ? getUserErrorMessage(err, 'Kode OTP salah atau sudah kedaluwarsa.')
            : extractErrorMessage(err, 'Gagal memverifikasi kode OTP. Silakan coba lagi.', 'Verifikasi OTP login belum tersedia di server. Silakan hubungi administrator.')
        return { success: false, message }
      } finally {
        this.loading = false
      }
    },

    /** Kirim ulang kode OTP login. */
    async resendLoginOtp(): Promise<AuthActionResult> {
      const pending = this.pendingLoginOtp
      if (!pending) {
        return { success: false, message: 'Sesi verifikasi tidak ditemukan. Silakan login ulang.' }
      }

      if (pending.source === 'dummy') {
        pending.expiresAt = computeOtpExpiry()
        return { success: true, message: 'Kode OTP baru telah dikirim (mode uji).' }
      }

      try {
        const response = await api.post<AuthResponseData>('/auth/login/resend-otp', {
          challenge_token: pending.challengeToken,
        })
        const data = normalizeAuthResponse(response.data)
        pending.challengeToken = resolveChallengeToken(data) || pending.challengeToken
        pending.expiresAt = computeOtpExpiry(data.otp_expires_in)
        return { success: true, message: pickMessage(data) || 'Kode OTP baru telah dikirim.' }
      } catch (err: unknown) {
        return { success: false, message: extractErrorMessage(err, 'Gagal mengirim ulang kode OTP.', 'Verifikasi OTP login belum tersedia di server. Silakan hubungi administrator.') }
      }
    },

    /** Batalkan login yang sedang menunggu OTP (tombol "Kembali"). */
    cancelLoginOtp() {
      const pending = this.pendingLoginOtp
      this.pendingLoginOtp = null
      // Mode dummy: token asli sudah terbit di BE, jadi cabut agar tidak menggantung.
      const heldToken = pending?.heldSession ? resolveAccessToken(pending.heldSession) : null
      if (heldToken) {
        api
          .get('/logout', { headers: { Authorization: `Bearer ${heldToken}` } })
          .catch(() => {
            // Abaikan: token tetap tidak pernah disimpan di browser.
          })
      }
    },

    /**
     * Memuat menu dinamis pengguna aktif.
     * Catatan: Endpoint lama POST /api/user/validate mencari tabel dbflmenuapp (mobile/APK)
     * yang tidak ada di database web. Untuk web, menu dimuat melalui GET /api/menuweb.
     */
    async validateAndFetchMenu() {
      await this.syncSidebarMenu()
    },

    /** POST /api/auth/forgot-password — kirim kode OTP 6 digit ke email. */
    async forgotPassword(email: string): Promise<AuthActionResult> {
      try {
        const { data } = await api.post<{ message?: string }>('/auth/forgot-password', { email })
        return { success: true, message: data?.message || 'Kode OTP telah dikirim ke email Anda.' }
      } catch (err) {
        return { success: false, message: extractErrorMessage(err, 'Gagal mengirim kode OTP. Silakan coba beberapa saat lagi.') }
      }
    },

    /** POST /api/auth/verify-otp — cek kode OTP tanpa menandainya terpakai. */
    async verifyOtp(email: string, otp: string): Promise<AuthActionResult> {
      try {
        const { data } = await api.post<{ message?: string }>('/auth/verify-otp', { email, otp })
        return { success: true, message: data?.message || 'Kode OTP valid.' }
      } catch (err) {
        return { success: false, message: extractErrorMessage(err, 'Gagal memverifikasi kode OTP. Silakan coba beberapa saat lagi.') }
      }
    },

    /** POST /api/auth/reset-password — simpan password baru, OTP ditandai terpakai. */
    async resetPassword(payload: ResetPasswordPayload): Promise<AuthActionResult> {
      try {
        const { data } = await api.post<{ message?: string }>('/auth/reset-password', payload)
        return { success: true, message: data?.message || 'Password berhasil diperbarui.' }
      } catch (err) {
        return { success: false, message: extractErrorMessage(err, 'Gagal menyimpan password baru. Silakan coba beberapa saat lagi.') }
      }
    },

    /**
     * Logout: panggil endpoint backend lalu bersihkan seluruh state & localStorage.
     * Endpoint: GET /api/logout
     */
    async logout() {
      const notificationStore = useNotificationStore()
      const token = this.token || localStorage.getItem('token')

      // Putuskan sesi lokal terlebih dahulu agar route guard langsung menganggap
      // pengguna sudah logout meskipun cleanup backend masih berlangsung.
      this.token = null
      this.user = null
      this.menuuser = []
      this.error = null
      this.pendingLoginOtp = null
      localStorage.removeItem('token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('user')
      localStorage.removeItem('menuuser')
      localStorage.removeItem('raw_user_menus')

      try {
        stopPermissionWatcher()
        useMenu().resetMenu()
      } catch (e) {
        console.warn('Gagal mengembalikan menu sidebar:', e)
      }

      if (!token) {
        notificationStore.stop()
        return
      }

      const headers = { Authorization: `Bearer ${token}` }
      // Unregister harus dikirim sebelum /logout berpeluang menonaktifkan JWT lama.
      // Cleanup tetap berjalan di background agar kegagalan FCM tidak menahan navigasi user.
      const unregisterPromise = notificationStore.unregisterToken(token)
      notificationStore.stop()

      void unregisterPromise
        .catch((error) => {
          console.warn('Gagal menghapus FCM token dari backend:', error)
        })
        .then(() => api.get('/logout', { headers }))
        .catch((error) => {
          console.error('Logout error:', error)
        })
    }
  }
})
