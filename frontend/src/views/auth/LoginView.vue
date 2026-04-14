<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
    <div class="w-full max-w-md">

      <!-- Logo -->
      <div class="text-center mb-8">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-xl font-bold shadow-sm">
          L
        </div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Welcome back</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Sign in to your Licencia account</p>
      </div>

      <div class="card p-8">
        <form @submit.prevent="handleLogin" class="space-y-5" novalidate>

          <!-- Email -->
          <div>
            <label class="label" for="email">Email address</label>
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
            <div class="flex items-center justify-between">
              <label class="label" for="password">Password</label>
            </div>
            <div class="relative mt-1">
              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                class="input pr-10"
                :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.password }"
                placeholder="••••••••"
                @blur="validatePassword"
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
            <span>{{ loading ? 'Signing in…' : 'Sign in' }}</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
          Don't have an account?
          <RouterLink to="/register" class="font-medium text-brand-600 hover:text-brand-700 hover:underline">
            Create one
          </RouterLink>
        </p>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { EyeIcon, EyeSlashIcon, ExclamationCircleIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

const router = useRouter()
const route  = useRoute()
const auth   = useAuthStore()

const form         = reactive({ email: '', password: '' })
const errors       = reactive({ email: '', password: '' })
const loading      = ref(false)
const error        = ref('')
const showPassword = ref(false)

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
  errors.password = form.password ? '' : 'Password is required.'
}

function validate(): boolean {
  validateEmail()
  validatePassword()
  return !errors.email && !errors.password
}

async function handleLogin() {
  error.value = ''
  if (!validate()) return

  loading.value = true
  try {
    await auth.login(form.email, form.password)
    const explicitRedirect = route.query.redirect as string | undefined
    const defaultLanding = auth.isSuperAdmin ? '/admin' : '/dashboard'
    router.push(explicitRedirect || defaultLanding)
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err?.response?.data?.message || 'Invalid email or password.'
  } finally {
    loading.value = false
  }
}
</script>
