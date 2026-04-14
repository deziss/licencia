import apiClient from './client'
import type { Invoice, Payment, BillingAnalytics, RecordPaymentInput } from '@/types'

export const billingApi = {
  // ── Analytics ──────────────────────────────────────────────────────────────
  getAnalytics: () =>
    apiClient.get<BillingAnalytics>('/billing/analytics'),

  // ── Invoices ───────────────────────────────────────────────────────────────
  listInvoices: (params?: { page?: number; limit?: number; customerId?: string; status?: string }) =>
    apiClient.get<{ data: Invoice[]; total: number }>('/invoices', { params }),

  getInvoice: (id: string) =>
    apiClient.get<Invoice>(`/invoices/${id}`),

  finalizeInvoice: (id: string) =>
    apiClient.patch<Invoice>(`/invoices/${id}/finalize`),

  recordPayment: (id: string, dto: RecordPaymentInput) =>
    apiClient.post<Payment>(`/invoices/${id}/payments`, dto),

  voidInvoice: (id: string) =>
    apiClient.post<void>(`/invoices/${id}/void`),

  // ── Payments ───────────────────────────────────────────────────────────────
  listPayments: (params?: { page?: number; limit?: number; invoiceId?: string; status?: string }) =>
    apiClient.get<{ data: Payment[]; total: number }>('/payments', { params }),
}
