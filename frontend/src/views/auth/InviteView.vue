<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
    <div class="w-full max-w-md">

      <!-- Logo -->
      <div class="text-center mb-8">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-xl font-bold shadow-sm">
          L
        </div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Accept Invitation</h1>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">
        Validating invite…
      </div>

      <!-- Invalid / Expired -->
      <div v-else-if="error" class="card p-8 text-center space-y-4">
        <div class="flex items-center justify-center h-12 w-12 mx-auto rounded-full bg-red-100 dark:bg-red-900/30">
          <ExclamationCircleIcon class="h-6 w-6 text-red-600 dark:text-red-400" />
        </div>
        <p class="text-sm font-medium text-gray-900 dark:text-white">{{ error }}</p>
        <RouterLink to="/register" class="btn-primary text-sm inline-block">Create a new workspace</RouterLink>
      </div>

      <!-- Valid invite -->
      <div v-else-if="invite" class="card p-8 space-y-6">

        <!-- Invite summary -->
        <div class="rounded-lg bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 px-4 py-3 text-sm">
          <p class="text-gray-700 dark:text-gray-300">
            You've been invited to join
            <strong class="text-gray-900 dark:text-white">{{ invite.tenant.name }}</strong>
            as
            <strong class="text-brand-700">{{ roleLabel }}</strong>.
          </p>
          <p class="text-xs text-gray-400 dark:text-gray-500 mt-1">Invite expires {{ formatDate(invite.expiresAt) }}</p>
        </div>

        <!-- Already logged in as a different user — just accept -->
        <div v-if="auth.isAuthenticated && auth.user?.email === invite.email" class="space-y-4">
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Accepting as <strong>{{ auth.user?.email }}</strong>
          </p>
          <p v-if="acceptError" class="text-sm text-red-600 dark:text-red-400">{{ acceptError }}</p>
          <button class="btn-primary w-full" :disabled="accepting" @click="handleAccept">
            <span v-if="accepting">Joining workspace…</span>
            <span v-else>Accept &amp; Go to Dashboard</span>
          </button>
        </div>

        <!-- New user — name + password form -->
        <form v-else class="space-y-4" @submit.prevent="handleAccept" novalidate>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            Create your account for <strong>{{ invite.email }}</strong> to join.
          </p>

          <div>
            <label class="label" for="name">Full name</label>
            <input
              id="name"
              v-model="form.displayName"
              type="text"
              autocomplete="name"
              class="input mt-1"
              :class="{ 'ring-red-400 dark:ring-red-500': errors.displayName }"
              placeholder="Your name"
              required
            />
            <p v-if="errors.displayName" class="mt-1 text-xs text-red-500 dark:text-red-400">{{ errors.displayName }}</p>
          </div>

          <div>
            <label class="label" for="password">Password</label>
            <div class="relative mt-1">
              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                class="input pr-10"
                :class="{ 'ring-red-400 dark:ring-red-500': errors.password }"
                placeholder="Min. 8 characters"
                required
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                @click="showPassword = !showPassword"
              >
                <EyeSlashIcon v-if="showPassword" class="h-4 w-4" />
                <EyeIcon v-else class="h-4 w-4" />
              </button>
            </div>
            <p v-if="errors.password" class="mt-1 text-xs text-red-500 dark:text-red-400">{{ errors.password }}</p>
          </div>

          <p v-if="acceptError" class="text-sm text-red-600 dark:text-red-400">{{ acceptError }}</p>

          <button type="submit" class="btn-primary w-full" :disabled="accepting">
            <ArrowPathIcon v-if="accepting" class="h-4 w-4 animate-spin inline mr-1" />
            <span>{{ accepting ? 'Creating account…' : 'Create account &amp; join' }}</span>
          </button>
        </form>

        <p class="text-center text-xs text-gray-400 dark:text-gray-500">
          Already have an account?
          <RouterLink to="/login" class="text-brand-600 hover:underline">Sign in</RouterLink>
        </p>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { EyeIcon, EyeSlashIcon, ArrowPathIcon, ExclamationCircleIcon } from '@heroicons/vue/24/outline'
import { tenantsApi } from '@/api/tenants.api'
import { useAuthStore } from '@/stores/auth.store'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const token = route.query.token as string

const loading = ref(true)
const error = ref('')
const invite = ref<{ email: string; role: string; tenant: { id: string; name: string; slug: string }; expiresAt: string } | null>(null)

const accepting = ref(false)
const acceptError = ref('')
const showPassword = ref(false)
const form = reactive({ displayName: '', password: '' })
const errors = reactive({ displayName: '', password: '' })

const roleLabel = computed(() => {
  const r = invite.value?.role ?? ''
  return r === 'TENANT_ADMIN' ? 'Admin' : r === 'TENANT_MEMBER' ? 'Member' : r
})

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function validate() {
  errors.displayName = ''
  errors.password = ''
  let ok = true
  if (!auth.isAuthenticated) {
    if (!form.displayName.trim()) { errors.displayName = 'Name is required'; ok = false }
    if (form.password.length < 8) { errors.password = 'Password must be at least 8 characters'; ok = false }
  }
  return ok
}

async function handleAccept() {
  if (!validate()) return
  accepting.value = true
  acceptError.value = ''
  try {
    const payload: Record<string, string> = {}
    if (!auth.isAuthenticated) {
      payload.displayName = form.displayName
      payload.password = form.password
    }
    const { data } = await tenantsApi.acceptInvite(token, payload)
    auth.persist(
      { accessToken: data.accessToken, refreshToken: data.refreshToken },
      data.user,
    )
    toast.success(`Joined ${invite.value?.tenant.name}!`)
    router.push('/dashboard')
  } catch (e: any) {
    acceptError.value = e?.response?.data?.message ?? 'Failed to accept invite'
  } finally {
    accepting.value = false
  }
}

onMounted(async () => {
  if (!token) {
    error.value = 'No invite token provided.'
    loading.value = false
    return
  }
  try {
    const { data } = await tenantsApi.getInvite(token)
    invite.value = data
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? 'Invite is invalid or expired.'
  } finally {
    loading.value = false
  }
})
</script>
