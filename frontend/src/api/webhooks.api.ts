import apiClient from './client'
import type { WebhookEndpoint, WebhookDelivery, PaginationParams } from '@/types'

export const webhooksApi = {
  listEndpoints: (params?: PaginationParams) =>
    apiClient.get<WebhookEndpoint[]>('/webhooks', { params }),

  createEndpoint: (data: Partial<WebhookEndpoint>) =>
    apiClient.post<WebhookEndpoint>('/webhooks', data),

  getEndpoint: (id: string) =>
    apiClient.get<WebhookEndpoint>(`/webhooks/${id}`),

  updateEndpoint: (id: string, data: Partial<WebhookEndpoint>) =>
    apiClient.patch<WebhookEndpoint>(`/webhooks/${id}`, data),

  deleteEndpoint: (id: string) =>
    apiClient.delete(`/webhooks/${id}`),

  listDeliveries: (endpointId: string, params?: PaginationParams) =>
    apiClient.get<WebhookDelivery[]>(`/webhooks/${endpointId}/deliveries`, { params }),

  testEndpoint: (endpointId: string) =>
    apiClient.post(`/webhooks/${endpointId}/test`),

  replayDelivery: (deliveryId: string) =>
    apiClient.post(`/webhooks/deliveries/${deliveryId}/replay`),
}
