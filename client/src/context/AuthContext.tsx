import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { message } from 'antd';
import type { User } from '@/types';
import { authApi } from '@/services/api';
import io, { Socket } from 'socket.io-client';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  wsConnected: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

let globalSocket: Socket | null = null;

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;

  const refreshUser = useCallback(async () => {
    try {
      const freshUser = await authApi.getCurrentUser();
      setUser(freshUser);
      localStorage.setItem('user', JSON.stringify(freshUser));
      console.log('[Auth] 用户信息已刷新');
      return freshUser;
    } catch (error: any) {
      console.error('[Auth] 刷新用户信息失败:', error);
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
      }
      throw error;
    }
  }, []);

  const handlePermissionsChanged = useCallback(async () => {
    console.log('[Auth] 收到权限变更通知，正在刷新用户信息...');
    
    const oldPermissions = user?.permissions || [];
    
    try {
      const freshUser = await refreshUser();
      
      const newPermissions = freshUser?.permissions || [];
      
      const added = newPermissions.filter(p => !oldPermissions.includes(p));
      const removed = oldPermissions.filter(p => !newPermissions.includes(p));
      
      if (added.length > 0 || removed.length > 0) {
        message.info(
          <div>
            <div><strong>权限已更新</strong></div>
            {added.length > 0 && <div style={{ fontSize: 12, color: '#52c41a' }}>+ 新增: {added.join(', ')}</div>}
            {removed.length > 0 && <div style={{ fontSize: 12, color: '#ff4d4f' }}>- 移除: {removed.join(', ')}</div>}
          </div>,
          5
        );
        console.log('[Auth] 权限变更 - 新增:', added, '移除:', removed);
      } else {
        message.success('权限配置已更新', 2);
      }
    } catch (error) {
      console.error('[Auth] 权限变更刷新失败:', error);
      message.error('权限更新失败，请刷新页面');
    }
  }, [user?.permissions, refreshUser]);

  const connectWebSocket = useCallback(() => {
    if (socketRef.current?.connected) {
      console.log('[WebSocket] 已有连接，跳过');
      return;
    }

    if (globalSocket) {
      globalSocket.disconnect();
      globalSocket = null;
    }

    console.log('[WebSocket] 正在连接...');

    const socket = io('/', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: maxReconnectAttempts,
      timeout: 20000,
    });

    socketRef.current = socket;
    globalSocket = socket;

    socket.on('connect', () => {
      console.log('[WebSocket] 已连接 (ID:', socket.id, ')');
      setWsConnected(true);
      reconnectAttempts.current = 0;
    });

    socket.on('disconnect', (reason) => {
      console.log('[WebSocket] 已断开连接，原因:', reason);
      setWsConnected(false);
    });

    socket.on('connect_error', (error) => {
      console.error('[WebSocket] 连接错误:', error.message);
      reconnectAttempts.current++;
      
      if (reconnectAttempts.current >= maxReconnectAttempts) {
        console.error('[WebSocket] 达到最大重连次数，停止重连');
        message.warning('WebSocket 连接失败，实时同步功能可能不可用', 5);
      }
    });

    socket.on('reconnect', (attemptNumber) => {
      console.log('[WebSocket] 重连成功，尝试次数:', attemptNumber);
      setWsConnected(true);
      message.success('已重新连接到服务器', 2);
    });

    socket.on('permissions:changed', handlePermissionsChanged);

    socket.on('error', (error) => {
      console.error('[WebSocket] 错误:', error);
    });

    return socket;
  }, [handlePermissionsChanged]);

  const disconnectWebSocket = useCallback(() => {
    if (socketRef.current) {
      console.log('[WebSocket] 断开连接...');
      socketRef.current.off('permissions:changed', handlePermissionsChanged);
      socketRef.current.disconnect();
      socketRef.current = null;
      globalSocket = null;
      setWsConnected(false);
    }
  }, [handlePermissionsChanged]);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('token');
      const savedUser = localStorage.getItem('user');
      
      if (token && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          setUser(parsedUser);
          
          try {
            await refreshUser();
          } catch (error) {
            console.warn('[Auth] 使用缓存的用户信息，刷新失败');
          }
        } catch (error) {
          console.error('[Auth] 初始化失败，清除认证信息:', error);
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setUser(null);
        }
      }
      setLoading(false);
    };

    initAuth();

    return () => {
      disconnectWebSocket();
    };
  }, [refreshUser, disconnectWebSocket]);

  useEffect(() => {
    if (user && !socketRef.current) {
      console.log('[Auth] 用户已登录，建立 WebSocket 连接');
      connectWebSocket();
    } else if (!user && socketRef.current) {
      console.log('[Auth] 用户已登出，断开 WebSocket 连接');
      disconnectWebSocket();
    }
  }, [user, connectWebSocket, disconnectWebSocket]);

  const login = async (username: string, password: string) => {
    console.log('[Auth] 尝试登录:', username);
    
    const { token, user: userData } = await authApi.login(username, password);
    
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    
    console.log('[Auth] 登录成功:', userData.username, '角色:', userData.role.name);
    console.log('[Auth] 用户权限:', userData.permissions);
  };

  const logout = async () => {
    console.log('[Auth] 登出...');
    
    try {
      await authApi.logout();
    } catch (error) {
      console.error('[Auth] 登出 API 调用失败:', error);
    }
    
    disconnectWebSocket();
    
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    
    console.log('[Auth] 已登出');
  };

  const hasPermission = useCallback((permission: string): boolean => {
    if (!user) {
      console.warn('[Auth] 权限检查失败：用户未登录');
      return false;
    }
    
    const hasAccess = user.permissions.includes(permission);
    
    if (!hasAccess) {
      console.log(`[Auth] 权限检查: ${permission} → 拒绝`);
    }
    
    return hasAccess;
  }, [user]);

  const contextValue = {
    user,
    loading,
    wsConnected,
    login,
    logout,
    hasPermission,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
