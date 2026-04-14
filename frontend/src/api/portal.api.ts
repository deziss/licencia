import apiClient from './client'
import type { LicenseKey, Subscription } from '@/types'

export const portalApi = {
  getLicenses:      () => apiClient.get<LicenseKey[]>('/portal/licenses'),
  getSubscriptions: () => apiClient.get<Subscription[]>('/portal/subscriptions'),
  getUsage:         () => apiClient.get<any[]>('/portal/usage'),
}
