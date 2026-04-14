<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
    <div class="w-full max-w-lg">

      <!-- Logo -->
      <div class="text-center mb-8">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white text-xl font-bold shadow-sm">
          L
        </div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Set up your workspace</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Welcome, {{ auth.user?.displayName || 'there' }}! Let's create your organization.
        </p>
      </div>

      <!-- Step indicator -->
      <div class="flex items-center justify-center gap-2 mb-6">
        <div class="flex items-center gap-1.5">
          <div class="h-6 w-6 rounded-full bg-green-500 text-white text-xs font-semibold flex items-center justify-center">
            <CheckIcon class="h-3.5 w-3.5" />
          </div>
          <span class="text-xs font-medium text-gray-400 dark:text-gray-500 line-through">Create account</span>
        </div>
        <div class="h-px w-8 bg-brand-300" />
        <div class="flex items-center gap-1.5">
          <div class="h-6 w-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">2</div>
          <span class="text-xs font-medium text-brand-600">Set up workspace</span>
        </div>
      </div>

      <div class="card p-8">
        <form @submit.prevent="handleCreate" class="space-y-6" novalidate>

          <!-- Company name -->
          <div>
            <label class="label" for="orgName">Organization name</label>
            <input
              id="orgName"
              v-model="form.name"
              type="text"
              class="input mt-1"
              :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.name }"
              placeholder="Acme Corp"
              @input="onNameInput"
              @blur="validateName"
            />
            <p v-if="errors.name" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.name }}</p>
          </div>

          <!-- Workspace slug -->
          <div>
            <label class="label" for="slug">Workspace ID</label>
            <div class="mt-1 flex rounded-md shadow-sm ring-1 ring-inset ring-gray-300 dark:ring-gray-600 focus-within:ring-2 focus-within:ring-brand-600"
              :class="{ 'ring-red-400 dark:ring-red-500 focus-within:ring-red-500': errors.slug }"
            >
              <span class="flex select-none items-center pl-3 text-gray-400 dark:text-gray-500 sm:text-sm">licencia.app/</span>
              <input
                id="slug"
                v-model="form.slug"
                type="text"
                class="block flex-1 border-0 bg-transparent py-1.5 pl-1 pr-3 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:ring-0 sm:text-sm sm:leading-6"
                placeholder="acme-corp"
                @input="slugEdited = true; validateSlug()"
                @blur="validateSlug"
              />
            </div>
            <p v-if="errors.slug" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.slug }}</p>
            <p v-else class="mt-1 text-xs text-gray-400 dark:text-gray-500">Lowercase letters, numbers, and hyphens only.</p>
          </div>

          <!-- Billing email (optional) -->
          <div>
            <label class="label" for="billingEmail">
              Billing email
              <span class="ml-1 font-normal text-gray-400 dark:text-gray-500">(optional)</span>
            </label>
            <input
              id="billingEmail"
              v-model="form.billingEmail"
              type="email"
              class="input mt-1"
              :class="{ 'ring-red-400 dark:ring-red-500 focus:ring-red-500': errors.billingEmail }"
              :placeholder="auth.user?.email || 'billing@company.com'"
              @blur="validateBillingEmail"
            />
            <p v-if="errors.billingEmail" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ errors.billingEmail }}</p>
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
            <span>{{ loading ? 'Creating workspace…' : 'Create workspace' }}</span>
          </button>
        </form>

        <!-- Sign out escape hatch -->
        <p class="mt-5 text-center text-xs text-gray-400 dark:text-gray-500">
          Wrong account?
          <button
            type="button"
            class="text-gray-500 dark:text-gray-400 underline hover:text-gray-700 dark:hover:text-gray-300"
            @click="handleSignOut"
          >
            Sign out
          </button>
        </p>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { tenantsApi } from '@/api/tenants.api'
import { CheckIcon, ExclamationCircleIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

const router = useRouter()
const auth   = useAuthStore()
const tenant = useTenantStore()

const form = reactive({ name: '', slug: '', billingEmail: '' })
const errors = reactive({ name: '', slug: '', billingEmail: '' })
const loading    = ref(false)
const error      = ref('')
const slugEdited = ref(false) // true once user manually edits slug

// Pre-fill billing email from the logged-in user
onMounted(() => {
  if (auth.user?.email) form.billingEmail = auth.user.email
})

// ── Slug generation ────────────────────────────────────────────────────────
function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function onNameInput() {
  if (!slugEdited.value) {
    form.slug = slugify(form.name)
  }
  validateName()
}

// ── Validation ─────────────────────────────────────────────────────────────
function validateName() {
  errors.name = form.name.trim() ? '' : 'Organization name is required.'
}

function validateSlug() {
  if (!form.slug) {
    errors.slug = 'Workspace ID is required.'
  } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) {
    errors.slug = 'Use only lowercase letters, numbers, and hyphens (no leading/trailing hyphens).'
  } else {
    errors.slug = ''
  }
}

function validateBillingEmail() {
  if (form.billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.billingEmail)) {
    errors.billingEmail = 'Enter a valid email address.'
  } else {
    errors.billingEmail = ''
  }
}

function validate(): boolean {
  validateName()
  validateSlug()
  validateBillingEmail()
  return !errors.name && !errors.slug && !errors.billingEmail
}

// ── Submit ─────────────────────────────────────────────────────────────────
async function handleCreate() {
  error.value = ''
  if (!validate()) return

  loading.value = true
  try {
    const { data } = await tenantsApi.create({
      name:         form.name.trim(),
      slug:         form.slug,
      billingEmail: form.billingEmail || undefined,
    })

    // Store the new tenant
    tenant.setTenant(data.tenant)

    // Persist fresh tokens (already include tenantId in JWT payload)
    auth.persist(
      { accessToken: data.accessToken, refreshToken: data.refreshToken },
      data.user,
    )

    router.push('/dashboard')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err?.response?.data?.message || 'Failed to create workspace. Please try again.'
  } finally {
    loading.value = false
  }
}

async function handleSignOut() {
  await auth.logout()
  router.push('/login')
}
</script>
