<template>
  <!-- Langkah 2: Verifikasi OTP -->
  <form
    v-if="step === 'otp'"
    class="theme-form login-form"
    novalidate
    @submit.prevent="submitOtp()"
  >
    <h4>Verifikasi Kode OTP</h4>
    <p>
      Langkah 2 dari 2 — masukkan {{ LOGIN_OTP_LENGTH }} digit kode yang dikirim ke
      <strong>{{ otpDestination }}</strong>.
    </p>
    <div v-if="dummyOtpCode" class="alert alert-light-info mb-3" role="note">
      Mode uji: OTP belum terhubung ke server. Gunakan kode
      <strong>{{ dummyOtpCode }}</strong>.
    </div>
    <div v-if="otpError" class="alert alert-light-danger mb-3" role="alert">
      {{ otpError }}
    </div>
    <div class="form-group">
      <label class="col-form-label pt-0" for="login-otp-0">Kode OTP</label>
      <div class="row g-2">
        <div v-for="(_, index) in otpDigits" :key="index" class="col">
          <input
            :id="`login-otp-${index}`"
            :ref="(el) => setOtpInput(el, index)"
            :value="otpDigits[index]"
            type="text"
            inputmode="numeric"
            :autocomplete="index === 0 ? 'one-time-code' : 'off'"
            maxlength="1"
            class="form-control text-center opt-text"
            :aria-label="`Digit OTP ke-${index + 1}`"
            :disabled="authStore.loading"
            @input="onOtpInput(index, $event)"
            @keydown="onOtpKeydown(index, $event)"
            @paste.prevent="onOtpPaste($event)"
          />
        </div>
      </div>
    </div>
    <button
      class="btn btn-primary btn-block w-100 mt-3"
      type="submit"
      :disabled="authStore.loading || !isOtpComplete"
    >
      <span
        v-if="authStore.loading"
        class="spinner-border spinner-border-sm me-2"
        role="status"
        aria-hidden="true"
      ></span>
      {{ authStore.loading ? 'Memverifikasi...' : 'Verifikasi & Masuk' }}
    </button>
    <div class="mt-4 mb-0 text-center">
      Tidak menerima kode?
      <button
        class="btn btn-link p-0 ms-1 align-baseline"
        type="button"
        :disabled="cooldown > 0 || resending"
        @click="resendOtp()"
      >
        {{ resending ? 'Mengirim...' : 'Kirim Ulang' }}
      </button>
      <span v-if="cooldown > 0" class="text-muted"> ({{ cooldown }}s)</span>
    </div>
    <p class="mt-2 mb-0 text-center">
      <a href="#" @click.prevent="backToCredentials()">Kembali ke login</a>
    </p>
  </form>

  <!-- Langkah 1: Email/username + password -->
  <form v-else class="theme-form login-form" @submit.prevent="submit()">
    <h4>Masuk ke akun</h4>
    <p>Masukkan email dan password untuk masuk</p>
    <div class="form-group">
      <InputWrapper :title="'Email'" :required="true">
        <InputField
          :formSubmitted="formSubmitted"
          :errorMessage="'Email wajib diisi.'"
          v-model:modelValue="form.email"
          :inputId="'email'"
          :placeholder="'nama@domain.com'"
          :inputType="'email'"
          :browserValidation="props.browserValidation"
        />
      </InputWrapper>
    </div>
    <div class="form-group">
      <InputWrapper :title="'Password'" :required="true">
        <div class="form-input position-relative">
          <InputField
            :formSubmitted="formSubmitted"
            :errorMessage="'Password wajib diisi.'"
            v-model:modelValue="form.password"
            :inputId="'password'"
            :placeholder="'*********'"
            :inputType="showPassword ? 'text' : 'password'"
            :browserValidation="props.browserValidation"
          >
          </InputField>
          <button
            class="password-visibility-toggle"
            type="button"
            :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
            :title="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
            :aria-pressed="showPassword"
            @click="togglePassword"
          >
            <EyeIcon v-if="showPassword" :size="22" aria-hidden="true" />
            <EyeClosedIcon v-else :size="22" aria-hidden="true" />
          </button>
        </div>
      </InputWrapper>
    </div>
    <div class="form-group mb-0">
      <div class="login-options">
        <div class="form-check">
          <input
            v-model="rememberPassword"
            class="checkbox-primary form-check-input"
            id="remember-password"
            type="checkbox"
            @change="handleRememberChange"
          />
          <label class="text-muted form-check-label" for="remember-password">Ingat saya</label>
        </div>
        <router-link class="link" :to="routes.Auth.ForgotPassword">Lupa password?</router-link>
      </div>
      <div class="text-end">
        <button
          class="btn btn-primary btn-block w-100 mt-3"
          type="submit"
          :disabled="authStore.loading"
        >
          <span
            v-if="authStore.loading"
            class="spinner-border spinner-border-sm me-2"
            role="status"
            aria-hidden="true"
          ></span>
          {{ authStore.loading ? 'Sedang masuk...' : 'Masuk' }}
        </button>
      </div>
    </div>
    <p class="mt-4 mb-0 text-center">
      Belum punya akun?
      <router-link
        class="ms-2 fw-semibold register-link"
        style="color: var(--theme-default, #18a6e4)"
        :to="props.path"
        >Buat akun</router-link
      >
    </p>
  </form>
</template>

<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  nextTick,
  defineAsyncComponent,
  onMounted,
  onUnmounted,
  type ComponentPublicInstance,
} from 'vue'
import Swal from 'sweetalert2'
import { useRouter } from 'vue-router'
import { initInputField } from '@/core/data/common'
import { resetForm } from '@/utils/index'
import { toast } from 'vue3-toastify'
import { validateForm } from '@/utils/validators/formValidators'
import { routes } from '@/router/routes'
import { useAuthStore, LOGIN_OTP_LENGTH } from '@/store/auth'
import { EyeIcon } from '@solar-icons/vue/bold-duotone/eye'
import { EyeClosedIcon } from '@solar-icons/vue/bold-duotone/eye-closed'

const InputWrapper = defineAsyncComponent(
  () => import('@/components/shared/formElements/InputWrapper.vue')
)
const InputField = defineAsyncComponent(
  () => import('@/components/shared/formElements/InputField.vue')
)

const props = withDefaults(
  defineProps<{
    path: string
    browserValidation?: boolean
    sweetAlert?: boolean
    storeDetails?: boolean
  }>(),
  {
    browserValidation: false,
    sweetAlert: false,
    storeDetails: true,
  }
)

const router = useRouter()
const authStore = useAuthStore()

const REMEMBERED_LOGIN_KEY = 'mhj_remembered_login'

const formSubmitted = ref(false)
const showPassword = ref(false)
const rememberPassword = ref(false)

let form = reactive({
  email: initInputField(),
  password: initInputField(),
})

onMounted(() => {
  try {
    const savedLogin = localStorage.getItem(REMEMBERED_LOGIN_KEY)
    if (!savedLogin) return

    const credentials = JSON.parse(savedLogin) as { email?: unknown; password?: unknown }
    if (typeof credentials.email !== 'string' || typeof credentials.password !== 'string') {
      removeRememberedLogin()
      return
    }

    form.email.data = credentials.email
    form.password.data = credentials.password
    rememberPassword.value = true
  } catch {
    removeRememberedLogin()
  }
})

function removeRememberedLogin() {
  try {
    localStorage.removeItem(REMEMBERED_LOGIN_KEY)
  } catch {
    // Abaikan jika browser memblokir penyimpanan lokal.
  }
}

function handleRememberChange() {
  if (!rememberPassword.value) {
    removeRememberedLogin()
  }
}

function saveRememberedLogin(email: string, password: string) {
  try {
    if (!rememberPassword.value) {
      removeRememberedLogin()
      return
    }

    localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify({ email, password }))
  } catch {
    // Login tetap dilanjutkan bila browser memblokir penyimpanan lokal.
  }
}

function togglePassword() {
  showPassword.value = !showPassword.value
}

function finishLogin(credentials: { email: string; password: string }, message?: string) {
  saveRememberedLogin(credentials.email, credentials.password)
  toast.success(message || 'Login Berhasil!')
  router.replace(routes.Dashboards.Default)
}

// ── Langkah 2: OTP ────────────────────────────────────────────────────────────
const RESEND_COOLDOWN_SECONDS = 60

const step = ref<'credentials' | 'otp'>('credentials')
const otpDigits = ref<string[]>(Array(LOGIN_OTP_LENGTH).fill(''))
const otpInputs: (HTMLInputElement | null)[] = []
const otpError = ref('')
const resending = ref(false)
const cooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null
let pendingCredentials: { email: string; password: string } | null = null

const otpCode = computed(() => otpDigits.value.join(''))
const isOtpComplete = computed(() =>
  new RegExp(`^\\d{${LOGIN_OTP_LENGTH}}$`).test(otpCode.value)
)
const otpDestination = computed(
  () => authStore.pendingLoginOtp?.destination || 'email/nomor terdaftar Anda'
)
const dummyOtpCode = computed(() =>
  authStore.pendingLoginOtp?.source === 'dummy' ? authStore.pendingLoginOtp.dummyCode : ''
)

function setOtpInput(el: Element | ComponentPublicInstance | null, index: number) {
  otpInputs[index] = el as HTMLInputElement | null
}

function focusOtp(index: number) {
  otpInputs[Math.max(0, Math.min(index, LOGIN_OTP_LENGTH - 1))]?.focus()
}

function resetOtp() {
  otpDigits.value = Array(LOGIN_OTP_LENGTH).fill('')
}

function stopCooldown() {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

function startCooldown() {
  stopCooldown()
  cooldown.value = RESEND_COOLDOWN_SECONDS
  cooldownTimer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) stopCooldown()
  }, 1000)
}

async function openOtpStep() {
  otpError.value = ''
  resetOtp()
  step.value = 'otp'
  startCooldown()
  await nextTick()
  focusOtp(0)
}

function onOtpInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement
  const digit = target.value.replace(/\D/g, '').slice(-1)
  otpDigits.value[index] = digit
  target.value = digit
  if (digit && index < LOGIN_OTP_LENGTH - 1) focusOtp(index + 1)
}

function onOtpKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !otpDigits.value[index] && index > 0) {
    focusOtp(index - 1)
  } else if (event.key === 'ArrowLeft') {
    focusOtp(index - 1)
  } else if (event.key === 'ArrowRight') {
    focusOtp(index + 1)
  }
}

function onOtpPaste(event: ClipboardEvent) {
  const digits = (event.clipboardData?.getData('text') ?? '')
    .replace(/\D/g, '')
    .slice(0, LOGIN_OTP_LENGTH)
  if (!digits) return
  otpDigits.value = Array.from({ length: LOGIN_OTP_LENGTH }, (_, i) => digits[i] ?? '')
  focusOtp(digits.length)
}

async function submitOtp() {
  otpError.value = ''
  if (!isOtpComplete.value) {
    otpError.value = `Lengkapi ${LOGIN_OTP_LENGTH} digit kode OTP.`
    return
  }

  const result = await authStore.verifyLoginOtp(otpCode.value)
  if (!result.success) {
    otpError.value = result.message
    resetOtp()
    focusOtp(0)
    return
  }

  stopCooldown()
  const credentials = pendingCredentials
  pendingCredentials = null
  if (credentials) {
    finishLogin(credentials, result.message)
  } else {
    toast.success(result.message || 'Login Berhasil!')
    router.replace(routes.Dashboards.Default)
  }
}

async function resendOtp() {
  if (cooldown.value > 0) return
  otpError.value = ''
  resending.value = true
  const result = await authStore.resendLoginOtp()
  resending.value = false

  if (!result.success) {
    otpError.value = result.message
    return
  }

  toast.success(result.message)
  resetOtp()
  startCooldown()
  focusOtp(0)
}

function backToCredentials() {
  authStore.cancelLoginOtp()
  pendingCredentials = null
  stopCooldown()
  cooldown.value = 0
  otpError.value = ''
  resetOtp()
  step.value = 'credentials'
}

onUnmounted(() => {
  stopCooldown()
  // Tinggalkan halaman sebelum OTP selesai → buang sesi yang tertahan.
  if (step.value === 'otp' && !authStore.isAuthenticated) authStore.cancelLoginOtp()
})

async function submit() {
  formSubmitted.value = true
  const { isValid, formData } = validateForm(form)

  if (isValid) {
    if (props.sweetAlert) {
      // Mode SweetAlert (halaman demo khusus sweetAlert di template Riho)
      Swal.fire('Berhasil!', `Email: ${formData.email}\nPassword: ${formData.password}`, 'success')
    } else {
      // ── Mode utama: Login ke backend API Laravel MHJ CRM ──
      const credentials = {
        email: formData.email as string,
        password: formData.password as string,
      }
      const result = await authStore.login(credentials)

      if (result.success && result.otpRequired) {
        // Password benar → lanjut verifikasi OTP. "Ingat saya" disimpan setelah OTP lolos.
        pendingCredentials = credentials
        await openOtpStep()
      } else if (result.success) {
        finishLogin(credentials, result.message)
      } else {
        toast.error(result.message || 'Login gagal, periksa email/username dan password Anda.')
      }
    }

    form = resetForm(form)
    formSubmitted.value = false
  } else if (props.sweetAlert) {
    Swal.fire('Gagal!', 'Masih ada data yang belum diisi. Silakan coba lagi.', 'error')
  } else {
    toast.error('Harap isi email dan password dengan benar.')
  }
}
</script>

<style scoped>
.login-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
}

.login-options .form-check {
  margin-bottom: 0;
}

.login-options .link {
  position: static !important;
  white-space: nowrap;
}

.register-link {
  text-decoration: none;
}
.register-link:hover,
.register-link:focus {
  text-decoration: underline;
}
</style>

<style scoped>
.password-visibility-toggle {
  position: absolute;
  /* Input dikunci 50px, tombol 36px: (50 - 36) / 2 = 7px dari atas input.
     Jangan pakai top: 50% - container .form-input ikut memanjang saat pesan
     error muncul, sehingga ikon mata turun dan tertimpa ikon error. */
  top: 7px;
  right: 16px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  color: var(--theme-default);
  background: transparent;
  border: 0;
  border-radius: 8px;
  transition: color 0.2s ease, background-color 0.2s ease;
}

.password-visibility-toggle:hover {
  color: var(--app-primary-deep, #032a4e);
  background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.1);
}

.password-visibility-toggle:focus-visible {
  outline: 2px solid var(--theme-default);
  outline-offset: 2px;
}

.form-input :deep(.form-control) {
  height: 50px;
  padding-right: 60px;
}

/* Ikon "!" bawaan Bootstrap berada di kanan input dan menumpuk dengan ikon
   mata. Pesan error di bawah input + border merah sudah cukup jelas. */
.form-input :deep(.form-control.is-invalid) {
  background-image: none;
}

.form-input :deep(.form-control)::-ms-reveal,
.form-input :deep(.form-control)::-ms-clear {
  display: none;
}
</style>

