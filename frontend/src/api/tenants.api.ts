import apiClient from './client'
import type { Tenant, TenantMember, PaginatedResponse, PaginationParams } from '@/types'

export const tenantsApi = {
  list: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<Tenant>>('/tenants', { params }),

  create: (data: Partial<Tenant>) =>
    apiClient.post<Tenant>('/tenants', data),

  get: (id: string) =>
    apiClient.get<Tenant>(`/tenants/${id}`),

  update: (id: string, data: Partial<Tenant>) =>
    apiClient.patch<Tenant>(`/tenants/${id}`, data),

  delete: (id: string) =>
    apiClient.delete(`/tenants/${id}`),

  listMembers: (id: string) =>
    apiClient.get<TenantMember[]>(`/tenants/${id}/members`),

  addMember: (id: string, data: { userId: string; role: string }) =>
    apiClient.post<TenantMember>(`/tenants/${id}/members`, data),

  removeMember: (tenantId: string, userId: string) =>
    apiClient.delete(`/tenants/${tenantId}/members/${userId}`),
}
