import apiClient from './client'
import type { Tenant, TenantMember, PaginatedResponse, PaginationParams, User } from '@/types'

export interface InviteInfo {
  email: string
  role: string
  tenant: { id: string; name: string; slug: string }
  expiresAt: string
}

export interface CreateTenantResponse {
  tenant: Tenant
  accessToken: string
  refreshToken: string
  user: User & { tenantId: string }
}

export const tenantsApi = {
  list: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<Tenant>>('/tenants', { params }),

  create: (data: Partial<Tenant>) =>
    apiClient.post<CreateTenantResponse>('/tenants', data),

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

  removeMember: (tenantId: string, memberId: string) =>
    apiClient.delete(`/tenants/${tenantId}/members/${memberId}`),

  // ── Invites ──────────────────────────────────────────────────────────────
  createInvite: (tenantId: string, data: { email: string; role?: string }) =>
    apiClient.post(`/tenants/${tenantId}/invites`, data),

  getInvite: (token: string) =>
    apiClient.get<InviteInfo>(`/tenants/invites/${token}`),

  acceptInvite: (token: string, data: { displayName?: string; password?: string }) =>
    apiClient.post<{ accessToken: string; refreshToken: string; user: any }>(`/tenants/invites/${token}/accept`, data),
}
