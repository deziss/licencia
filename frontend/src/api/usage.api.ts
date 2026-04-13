import apiClient from './client'
import type { UsageSummary, UsageAggregate, PaginationParams } from '@/types'

export const usageApi = {
  getSummary: (params?: { periodStart?: string; periodEnd?: string }) =>
    apiClient.get<UsageSummary[]>('/usage/summary', { params }),

  getAggregates: (params?: PaginationParams & { featureId?: string; customerId?: string; periodStart?: string; periodEnd?: string }) =>
    apiClient.get<UsageAggregate[]>('/usage/aggregates', { params }),

  exportEvents: (params?: { periodStart?: string; periodEnd?: string; format?: 'csv' | 'json' }) =>
    apiClient.get('/usage/export', { params, responseType: 'blob' }),
}
