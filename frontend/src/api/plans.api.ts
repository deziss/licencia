import apiClient from './client'
import type { Plan, PlanEntitlement, PriceComponent, PaginatedResponse, PaginationParams } from '@/types'

export const plansApi = {
  list: (params?: PaginationParams & { productId?: string }) =>
    apiClient.get<PaginatedResponse<Plan>>('/plans', { params }),

  create: (data: Partial<Plan>) =>
    apiClient.post<Plan>('/plans', data),

  get: (id: string) =>
    apiClient.get<Plan>(`/plans/${id}`),

  update: (id: string, data: Partial<Plan>) =>
    apiClient.patch<Plan>(`/plans/${id}`, data),

  delete: (id: string) =>
    apiClient.delete(`/plans/${id}`),

  upsertEntitlements: (planId: string, entitlements: Partial<PlanEntitlement>[]) =>
    apiClient.put<PlanEntitlement[]>(`/plans/${planId}/entitlements`, { entitlements }),

  upsertPriceComponents: (planId: string, components: Partial<PriceComponent>[]) =>
    apiClient.put<PriceComponent[]>(`/plans/${planId}/price-components`, { components }),
}
