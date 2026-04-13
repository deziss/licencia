import apiClient from './client'
import type { Product, Feature, PaginatedResponse, PaginationParams } from '@/types'

export const productsApi = {
  list: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<Product>>('/products', { params }),

  create: (data: Partial<Product>) =>
    apiClient.post<Product>('/products', data),

  get: (id: string) =>
    apiClient.get<Product>(`/products/${id}`),

  update: (id: string, data: Partial<Product>) =>
    apiClient.patch<Product>(`/products/${id}`, data),

  delete: (id: string) =>
    apiClient.delete(`/products/${id}`),

  listFeatures: (productId: string) =>
    apiClient.get<Feature[]>(`/products/${productId}/features`),

  createFeature: (productId: string, data: Partial<Feature>) =>
    apiClient.post<Feature>(`/products/${productId}/features`, data),

  updateFeature: (productId: string, featureId: string, data: Partial<Feature>) =>
    apiClient.patch<Feature>(`/products/${productId}/features/${featureId}`, data),

  deleteFeature: (productId: string, featureId: string) =>
    apiClient.delete(`/products/${productId}/features/${featureId}`),
}
