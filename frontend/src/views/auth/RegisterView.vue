<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 px-4">
    <div class="w-full max-w-md">
      <div class="text-center mb-8">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-xl font-bold">
          L
        </div>
        <h1 class="text-2xl font-bold text-gray-900">Create account</h1>
        <p class="mt-1 text-sm text-gray-500">Set up the platform owner account</p>
      </div>

      <div class="card p-8">
        <form @submit.prevent="handleRegister" class="space-y-5">
          <div>
            <label class="label">Name</label>
            <input v-model="form.name" type="text" required class="input mt-1" placeholder="Your name" />
          </div>
          <div>
            <label class="label">Email</label>
            <input v-model="form.email" type="email" required class="input mt-1" placeholder="you@company.com" />
          </div>
          <div>
            <label class="label">Password</label>
            <input v-model="form.password" type="password" required class="input mt-1" placeholder="Min 8 characters" />
          </div>

          <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

          <button type="submit" class="btn-primary w-full justify-center py-2.5" :disabled="loading">
            <span v-if="loading">Creating…</span>
            <span v-else>Create account</span>
          </button>
        </form>

        <p class="mt-4 text-center text-sm text-gray-500">
          Already have an account?
          <RouterLink to="/login" class="text-brand-600 font-medium hover:underline">Sign in</RouterLink>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth.api'
import { useAuthStore } from '@/stores/auth.store'

const router = useRouter()
const auth = useAuthStore()

const form = reactive({ name: '', email: '', password: '' })
const loading = ref(false)
const error = ref('')

async function handleRegister() {
  error.value = ''
  loading.value = true
  try {
    // Register then login to get tokens
    await authApi.register(form.email, form.password, form.name)
    await auth.login(form.email, form.password)
    router.push('/dashboard')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err?.response?.data?.message || 'Registration failed.'
  } finally {
    loading.value = false
  }
}

</script>
