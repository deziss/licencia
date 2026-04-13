import apiClient from './client'
import type { Subscription, PaginatedResponse, PaginationParams } from '@/types'

export const subscriptionsApi = {
  list: (params?: PaginationParams & { customerId?: string; status?: string }) =>
    apiClient.get<PaginatedResponse<Subscription>>('/subscriptions', { params }),

  create: (data: { customerId: string; planId: string; quantity?: number }) =>
    apiClient.post<Subscription>('/subscriptions', data),

  get: (id: string) =>
    apiClient.get<Subscription>(`/subscriptions/${id}`),

  changePlan: (id: string, planId: string) =>
    apiClient.post<Subscription>(`/subscriptions/${id}/change-plan`, { planId }),

  cancel: (id: string, immediate?: boolean) =>
    apiClient.post<Subscription>(`/subscriptions/${id}/cancel`, { immediate }),

  pause: (id: string) =>
    apiClient.post<Subscription>(`/subscriptions/${id}/pause`),

  resume: (id: string) =>
    apiClient.post<Subscription>(`/subscriptions/${id}/resume`),
}
