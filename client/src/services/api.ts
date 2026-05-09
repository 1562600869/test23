import axios from 'axios';
import type { User, Role, Permission, AuditLog, LoginResponse, PaginatedResponse } from '@/types';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (username: string, password: string): Promise<LoginResponse> =>
    api.post('/auth/login', { username, password }).then((r) => r.data),
  
  getCurrentUser: (): Promise<User> =>
    api.get('/auth/me').then((r) => r.data),
  
  logout: (): Promise<void> =>
    api.post('/auth/logout').then((r) => r.data),
};

export const userApi = {
  getList: (): Promise<User[]> =>
    api.get('/users').then((r) => r.data),
  
  create: (data: { username: string; password: string; email?: string; name?: string; roleId: number }): Promise<User> =>
    api.post('/users', data).then((r) => r.data),
  
  update: (id: number, data: Partial<{ email?: string; name?: string; roleId?: number; password?: string }>): Promise<User> =>
    api.put(`/users/${id}`, data).then((r) => r.data),
  
  delete: (id: number): Promise<void> =>
    api.delete(`/users/${id}`).then((r) => r.data),
};

export const roleApi = {
  getList: (): Promise<Role[]> =>
    api.get('/roles').then((r) => r.data),
  
  create: (data: { name: string; description?: string; permissionIds?: number[] }): Promise<Role> =>
    api.post('/roles', data).then((r) => r.data),
  
  update: (id: number, data: Partial<{ name?: string; description?: string; permissionIds?: number[] }>): Promise<Role> =>
    api.put(`/roles/${id}`, data).then((r) => r.data),
  
  delete: (id: number): Promise<void> =>
    api.delete(`/roles/${id}`).then((r) => r.data),
};

export const permissionApi = {
  getList: (): Promise<Permission[]> =>
    api.get('/permissions').then((r) => r.data),
};

export const auditLogApi = {
  getList: (page: number = 1, pageSize: number = 10): Promise<PaginatedResponse<AuditLog>> =>
    api.get('/audit-logs', { params: { page, pageSize } }).then((r) => r.data),
};

export default api;
