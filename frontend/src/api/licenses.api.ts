import apiClient from './client'
import type { LicenseKey, LicenseActivation, PaginatedResponse, PaginationParams } from '@/types'

export const licensesApi = {
  list: (params?: PaginationParams & { customerId?: string; status?: string }) =>
    apiClient.get<PaginatedResponse<LicenseKey>>('/licenses', { params }),

  generate: (data: {
    customerId: string
    type: string
    maxActivations?: number
    expiresAt?: string
    entitlements?: Record<string, unknown>
  }) => apiClient.post<LicenseKey>('/licenses/generate', data),

  get: (id: string) =>
    apiClient.get<LicenseKey>(`/licenses/${id}`),

  revoke: (id: string) =>
    apiClient.post<LicenseKey>(`/licenses/${id}/revoke`),

  listActivations: (id: string) =>
    apiClient.get<LicenseActivation[]>(`/licenses/${id}/activations`),

  deactivate: (licenseId: string, activationId: string) =>
    apiClient.delete(`/licenses/${licenseId}/activations/${activationId}`),
}
