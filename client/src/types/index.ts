export interface User {
  id: number;
  username: string;
  email: string | null;
  name: string | null;
  role: {
    id: number;
    name: string;
  };
  permissions: string[];
}

export interface Permission {
  id: number;
  resource: string;
  action: string;
  description: string | null;
  createdAt: string;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  permissions: Permission[];
  _count: {
    users: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: number;
  userId: number;
  username: string | null;
  name: string | null;
  resource: string;
  action: string;
  details: any | null;
  ip: string | null;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface MenuItem {
  key: string;
  label: string;
  icon?: string;
  path?: string;
  permission?: string;
  children?: MenuItem[];
}
