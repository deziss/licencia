import apiClient from './client'
import type { PlatformMetrics, AuditLog, ApiKey, PaginatedResponse, PaginationParams } from '@/types'

export const adminApi = {
  getPlatformMetrics: () =>
    apiClient.get<PlatformMetrics>('/admin/metrics'),

  getTenantStats: (tenantId: string) =>
    apiClient.get(`/admin/tenants/${tenantId}/stats`),

  listApiKeys: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<ApiKey>>('/api-keys', { params }),

  createApiKey: (data: { name: string; scopes: string[]; rateLimit?: number; expiresAt?: string }) =>
    apiClient.post<ApiKey>('/api-keys', data),

  revokeApiKey: (id: string) =>
    apiClient.delete(`/api-keys/${id}`),

  listAuditLogs: (params?: PaginationParams & { resource?: string; action?: string }) =>
    apiClient.get<PaginatedResponse<AuditLog>>('/audit', { params }),
}
