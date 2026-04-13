import apiClient from './client'
import type { Invoice, Payment, PaginatedResponse, PaginationParams } from '@/types'

export const billingApi = {
  listInvoices: (params?: PaginationParams & { customerId?: string; status?: string }) =>
    apiClient.get<PaginatedResponse<Invoice>>('/invoices', { params }),

  getInvoice: (id: string) =>
    apiClient.get<Invoice>(`/invoices/${id}`),

  finalizeInvoice: (id: string) =>
    apiClient.post<Invoice>(`/invoices/${id}/finalize`),

  voidInvoice: (id: string) =>
    apiClient.post<Invoice>(`/invoices/${id}/void`),

  listPayments: (params?: PaginationParams & { invoiceId?: string; status?: string }) =>
    apiClient.get<PaginatedResponse<Payment>>('/payments', { params }),

  getPayment: (id: string) =>
    apiClient.get<Payment>(`/payments/${id}`),
}
