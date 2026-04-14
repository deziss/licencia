import apiClient from './client'
import type { LoginResponse, User } from '@/types'

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResponse>('/auth/login', { email, password }),

  register: (email: string, password: string, displayName: string) =>
    apiClient.post<LoginResponse>('/auth/register', { email, password, displayName }),

  refresh: (refreshToken: string) =>
    apiClient.post<{ accessToken: string; refreshToken: string }>('/auth/refresh', { refreshToken }),

  logout: (refreshToken?: string) =>
    apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {}),

  me: () => apiClient.get<User>('/auth/me'),
}
