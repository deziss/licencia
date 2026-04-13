import apiClient from './client'
import type { Customer, PaginatedResponse, PaginationParams } from '@/types'

export const customersApi = {
  list: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<Customer>>('/customers', { params }),

  create: (data: Partial<Customer>) =>
    apiClient.post<Customer>('/customers', data),

  get: (id: string) =>
    apiClient.get<Customer>(`/customers/${id}`),

  update: (id: string, data: Partial<Customer>) =>
    apiClient.patch<Customer>(`/customers/${id}`, data),

  delete: (id: string) =>
    apiClient.delete(`/customers/${id}`),
}
