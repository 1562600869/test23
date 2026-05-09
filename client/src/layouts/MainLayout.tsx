import React, { useMemo, useState } from 'react';
import { Layout, Menu, Dropdown, Avatar, Tag, message, Typography, Space } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  TeamOutlined,
  AuditOutlined,
  SafetyOutlined,
  LogoutOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { MenuProps } from 'antd';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

interface MenuItemConfig {
  key: string;
  icon: React.ReactNode;
  label: string;
  permission?: string;
}

const ALL_MENU_ITEMS: MenuItemConfig[] = [
  {
    key: '/',
    icon: <DashboardOutlined />,
    label: '仪表盘',
  },
  {
    key: '/users',
    icon: <UserOutlined />,
    label: '用户管理',
    permission: 'user:list',
  },
  {
    key: '/roles',
    icon: <TeamOutlined />,
    label: '角色管理',
    permission: 'role:list',
  },
  {
    key: '/audit-logs',
    icon: <AuditOutlined />,
    label: '审计日志',
    permission: 'auditlog:list',
  },
];

const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const menuItems = useMemo<MenuProps['items']>(() => {
    return ALL_MENU_ITEMS
      .filter((item) => {
        if (!item.permission) {
          return true;
        }
        const hasAccess = hasPermission(item.permission);
        console.log(`[Menu] 检查权限 ${item.permission}: ${hasAccess ? '通过' : '拒绝'}`);
        return hasAccess;
      })
      .map((item) => ({
        key: item.key,
        icon: item.icon,
        label: item.label,
      }));
  }, [hasPermission]);

  console.log('[MainLayout] 当前权限:', user?.permissions);
  console.log('[MainLayout] 渲染菜单项:', menuItems?.map(m => m?.key));

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const handleLogout = async () => {
    try {
      await logout();
      message.success('已登出');
      navigate('/login');
    } catch (error) {
      console.error('登出失败:', error);
    }
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      label: (
        <Space direction="vertical" size={0} style={{ minWidth: 200 }}>
          <Text strong>
            {user?.name || user?.username}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {user?.email || '-'}
          </Text>
        </Space>
      ),
      disabled: true,
    },
    {
      key: 'role',
      icon: <SafetyOutlined />,
      label: (
        <span>
          角色: <Tag color="blue" style={{ marginLeft: 8 }}>{user?.role?.name}</Tag>
        </span>
      ),
      disabled: true,
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
        breakpoint="lg"
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: collapsed ? 14 : 18,
            fontWeight: 'bold',
            margin: 16,
            background: 'rgba(255,255,255,0.1)',
            borderRadius: 4,
          }}
        >
          {collapsed ? 'RBAC' : 'RBAC 权限管理系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 1px 4px rgba(0,21,41,.08)',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 500, color: '#1f1f1f' }}>
            {getPageTitle(location.pathname)}
          </div>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
            <div
              style={{
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '0 12px',
                borderRadius: 6,
                transition: 'background 0.3s',
                '&:hover': {
                  background: '#f5f5f5',
                },
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f5f5f5';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <Avatar size={32} icon={<UserOutlined />} />
              <span style={{ marginLeft: 12 }}>
                {user?.name || user?.username}
              </span>
              <DownOutlined style={{ fontSize: 12, marginLeft: 8, color: '#999' }} />
            </div>
          </Dropdown>
        </Header>
        <Content
          style={{
            margin: '24px 16px',
            padding: 24,
            background: '#fff',
            minHeight: 280,
            overflow: 'auto',
            borderRadius: 8,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

function getPageTitle(pathname: string): string {
  const titles: Record<string, string> = {
    '/': '仪表盘',
    '/users': '用户管理',
    '/roles': '角色管理',
    '/audit-logs': '审计日志',
  };
  return titles[pathname] || 'RBAC 权限管理系统';
}

export default MainLayout;
