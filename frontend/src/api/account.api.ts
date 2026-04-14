import apiClient from './client'
import type {
  TenantProfile, AccountBilling, PaymentMethod, Plan, Invoice,
  InvoiceLineItem, Payment, PaginatedResponse, DunningConfig,
} from '@/types'

export interface UpdateProfilePayload {
  name?: string
  billingEmail?: string
  billingAddress?: string
  billingCity?: string
  billingState?: string
  billingPostcode?: string
  billingCountry?: string
  taxId?: string
}

export interface SetPaymentMethodPayload {
  token: string
  brand: string
  last4: string
}

export const accountApi = {
  // Profile
  getProfile: () => apiClient.get<TenantProfile>('/account/profile'),
  updateProfile: (data: UpdateProfilePayload) =>
    apiClient.patch<TenantProfile>('/account/profile', data),

  // Billing
  getBilling: () => apiClient.get<AccountBilling>('/account/billing'),
  listPlans: () => apiClient.get<Plan[]>('/account/billing/plans'),

  upgrade: (planId: string) =>
    apiClient.post<{
      invoice: { id: string; invoiceNumber: string; amountDue: number; totalAmount: number } | null
      prorationAmount: number
    }>('/account/billing/upgrade', { planId }),

  payInvoice: (invoiceId: string) =>
    apiClient.post<Invoice & { lineItems: InvoiceLineItem[]; payments: Payment[] }>(
      `/account/billing/invoices/${invoiceId}/pay`,
    ),
  cancel: (reason?: string) =>
    apiClient.post<{ message: string }>('/account/billing/cancel', { reason }),
  resume: () =>
    apiClient.post<{ message: string }>('/account/billing/resume'),

  // Invoices
  listInvoices: (params?: { page?: number; limit?: number }) =>
    apiClient.get<PaginatedResponse<Invoice>>('/account/billing/invoices', { params }),
  getInvoice: (id: string) =>
    apiClient.get<Invoice & { lineItems: InvoiceLineItem[]; payments: Payment[] }>(`/account/billing/invoices/${id}`),

  // Payment method
  setPaymentMethod: (data: SetPaymentMethodPayload) =>
    apiClient.put<PaymentMethod>('/account/billing/payment-method', data),
  removePaymentMethod: () =>
    apiClient.delete<{ message: string }>('/account/billing/payment-method'),

  // Dunning config
  getDunningConfig: () =>
    apiClient.get<DunningConfig>('/account/dunning'),
  updateDunningConfig: (dto: { warningDays?: number; finalDays?: number; cancelDays?: number }) =>
    apiClient.patch<DunningConfig>('/account/dunning', dto),
}
