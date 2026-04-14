<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
    <div class="w-full max-w-md">

      <!-- Logo -->
      <div class="text-center mb-8">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-xl font-bold shadow-sm">
          L
        </div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Create your workspace</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Sign up to manage your products, plans &amp; licenses</p>
      </div>

      <!-- Step indicator -->
      <div class="flex items-center justify-center gap-2 mb-6">
        <div class="flex items-center gap-1.5">
          <div class="h-6 w-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">1</div>
          <span class="text-xs font-medium text-brand-600">Create account</span>
        </div>
        <div class="h-px w-8 bg-gray-300 dark:bg-gray-600" />
        <div class="flex items-center gap-1.5">
          <div class="h-6 w-6 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 text-xs font-semibold flex items-center justify-center">2</div>
          <span class="text-xs text-gray-400 dark:text-gray-500">Set up workspace</span>
        </div>
      </div>

      <div class="card p-8">
        <form @submit.prevent="handleRegister" class="space-y-5" novalidate>

          <!-- Name -->
          <div>
            <label class="label" for="name">Full name</label>
            <input
              id="name"
              v-model="form.name"
              type="text"
              autocomplete="name"
              class="input mt-1"
              :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.name }"
              placeholder="Your name"
              @blur="validateName"
            />
            <p v-if="errors.name" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.name }}</p>
          </div>

          <!-- Email -->
          <div>
            <label class="label" for="email">Work email</label>
            <input
              id="email"
              v-model="form.email"
              type="email"
              autocomplete="email"
              class="input mt-1"
              :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.email }"
              placeholder="you@company.com"
              @blur="validateEmail"
            />
            <p v-if="errors.email" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.email }}</p>
          </div>

          <!-- Password -->
          <div>
            <label class="label" for="password">Password</label>
            <div class="relative mt-1">
              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                class="input pr-10"
                :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.password }"
                placeholder="Min 8 characters"
                @blur="validatePassword"
                @input="validatePassword"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                @click="showPassword = !showPassword"
                tabindex="-1"
              >
                <EyeSlashIcon v-if="showPassword" class="h-4 w-4" />
                <EyeIcon v-else class="h-4 w-4" />
              </button>
            </div>
            <p v-if="errors.password" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.password }}</p>

            <!-- Password strength -->
            <div v-if="form.password" class="mt-2 space-y-1">
              <div class="flex gap-1">
                <div
                  v-for="i in 4"
                  :key="i"
                  class="h-1 flex-1 rounded-full transition-colors"
                  :class="i <= strength ? strengthColor : 'bg-gray-200 dark:bg-gray-700'"
                />
              </div>
              <p class="text-xs text-gray-500 dark:text-gray-400">
                {{ strengthLabel }}
              </p>
            </div>
          </div>

          <!-- Confirm password -->
          <div>
            <label class="label" for="confirm">Confirm password</label>
            <div class="relative mt-1">
              <input
                id="confirm"
                v-model="form.confirm"
                :type="showConfirm ? 'text' : 'password'"
                autocomplete="new-password"
                class="input pr-10"
                :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.confirm }"
                placeholder="Repeat your password"
                @blur="validateConfirm"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                @click="showConfirm = !showConfirm"
                tabindex="-1"
              >
                <EyeSlashIcon v-if="showConfirm" class="h-4 w-4" />
                <EyeIcon v-else class="h-4 w-4" />
              </button>
            </div>
            <p v-if="errors.confirm" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.confirm }}</p>
          </div>

          <!-- Global error -->
          <div
            v-if="error"
            class="flex items-center gap-2 rounded-md bg-red-50 dark:bg-red-900/30 px-3 py-2 text-sm text-red-700 dark:text-red-300 ring-1 ring-red-200 dark:ring-red-700"
          >
            <ExclamationCircleIcon class="h-4 w-4 shrink-0" />
            <span>{{ error }}</span>
          </div>

          <button
            type="submit"
            class="btn-primary w-full justify-center py-2.5 text-sm"
            :disabled="loading"
          >
            <ArrowPathIcon v-if="loading" class="h-4 w-4 animate-spin" />
            <span>{{ loading ? 'Creating account…' : 'Create account' }}</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
          Already have an account?
          <RouterLink to="/login" class="font-medium text-brand-600 hover:text-brand-700 hover:underline">
            Sign in
          </RouterLink>
        </p>
        <p class="mt-2 text-center text-sm text-gray-400 dark:text-gray-500">
          Have an invite link?
          <RouterLink to="/invite" class="font-medium text-brand-600 hover:text-brand-700 hover:underline">
            Accept invitation
          </RouterLink>
        </p>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth.api'
import { useAuthStore } from '@/stores/auth.store'
import { EyeIcon, EyeSlashIcon, ExclamationCircleIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

const router = useRouter()
const auth   = useAuthStore()

const form    = reactive({ name: '', email: '', password: '', confirm: '' })
const errors  = reactive({ name: '', email: '', password: '', confirm: '' })
const loading     = ref(false)
const error       = ref('')
const showPassword = ref(false)
const showConfirm  = ref(false)

// ── Password strength ──────────────────────────────────────────────────────
const strength = computed(() => {
  let score = 0
  const p = form.password
  if (p.length >= 8) score++
  if (/[A-Z]/.test(p)) score++
  if (/[0-9]/.test(p)) score++
  if (/[^A-Za-z0-9]/.test(p)) score++
  return score
})

const strengthColor = computed(() => {
  if (strength.value <= 1) return 'bg-red-500'
  if (strength.value === 2) return 'bg-yellow-400'
  if (strength.value === 3) return 'bg-blue-500'
  return 'bg-green-500'
})

const strengthLabel = computed(() => {
  if (strength.value <= 1) return 'Weak password'
  if (strength.value === 2) return 'Fair — add numbers or symbols'
  if (strength.value === 3) return 'Good password'
  return 'Strong password'
})

// ── Validation ─────────────────────────────────────────────────────────────
function validateName() {
  errors.name = form.name.trim() ? '' : 'Name is required.'
}

function validateEmail() {
  if (!form.email) {
    errors.email = 'Email is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = 'Enter a valid email address.'
  } else {
    errors.email = ''
  }
}

function validatePassword() {
  if (!form.password) {
    errors.password = 'Password is required.'
  } else if (form.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  } else {
    errors.password = ''
  }
  if (form.confirm) validateConfirm()
}

function validateConfirm() {
  errors.confirm = form.confirm === form.password ? '' : 'Passwords do not match.'
}

function validate(): boolean {
  validateName()
  validateEmail()
  validatePassword()
  validateConfirm()
  return !errors.name && !errors.email && !errors.password && !errors.confirm
}

async function handleRegister() {
  error.value = ''
  if (!validate()) return

  loading.value = true
  try {
    const { data } = await authApi.register(form.email, form.password, form.name)
    // register returns tokens — persist directly, no second login call needed
    auth.persist(
      { accessToken: data.accessToken, refreshToken: data.refreshToken },
      data.user,
    )
    router.push('/onboarding')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err?.response?.data?.message || 'Registration failed. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>
