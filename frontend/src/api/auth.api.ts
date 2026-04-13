import apiClient from './client'
import type { LoginResponse, User } from '@/types'

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResponse>('/auth/login', { email, password }),

  register: (email: string, password: string, displayName: string) =>
    apiClient.post<LoginResponse>('/auth/register', { email, password, displayName }),

  refresh: (refreshToken: string) =>
    apiClient.post<{ accessToken: string; refreshToken: string }>('/auth/refresh', { refreshToken }),

  logout: () => apiClient.post('/auth/logout'),

  me: () => apiClient.get<User>('/auth/me'),
}
