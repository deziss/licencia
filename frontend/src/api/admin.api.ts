import apiClient from './client'
import type {
  PlatformMetrics, AuditLog, ApiKey, AdminUser, TenantStats, TenantDetail,
  PaginatedResponse, PaginationParams, PlatformRole, UserStatus,
} from '@/types'

export interface ListAdminUsersParams extends PaginationParams {
  role?: PlatformRole
  status?: UserStatus
  tenantId?: string
}

export const adminApi = {
  getPlatformMetrics: () =>
    apiClient.get<PlatformMetrics>('/admin/metrics'),

  listUsers: (params?: ListAdminUsersParams) =>
    apiClient.get<PaginatedResponse<AdminUser>>('/admin/users', { params }),

  getUser: (id: string) =>
    apiClient.get<AdminUser>(`/admin/users/${id}`),

  getTenantDetail: (id: string) =>
    apiClient.get<TenantDetail>(`/admin/tenants/${id}`),

  getTenantStats: (tenantId: string) =>
    apiClient.get<TenantStats>(`/admin/tenants/${tenantId}/stats`),

  listApiKeys: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<ApiKey>>('/api-keys', { params }),

  createApiKey: (data: { name: string; scopes: string[]; rateLimit?: number; expiresAt?: string }) =>
    apiClient.post<ApiKey>('/api-keys', data),

  revokeApiKey: (id: string) =>
    apiClient.delete(`/api-keys/${id}`),

  listAuditLogs: (params?: PaginationParams & { resource?: string; action?: string }) =>
    apiClient.get<PaginatedResponse<AuditLog>>('/audit', { params }),
}
