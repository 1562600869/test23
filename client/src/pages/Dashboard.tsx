import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Tag, List, Typography } from 'antd';
import { 
  UserOutlined, 
  TeamOutlined, 
  SafetyCertificateOutlined,
  AuditOutlined
} from '@ant-design/icons';
import { useAuth } from '@/context/AuthContext';
import { userApi, roleApi, auditLogApi } from '@/services/api';
import type { AuditLog } from '@/types';

const { Title, Text } = Typography;

const Dashboard: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [stats, setStats] = useState({
    userCount: 0,
    roleCount: 0,
    logCount: 0,
  });
  const [recentLogs, setRecentLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [users, roles, logs] = await Promise.all([
          hasPermission('user:list') ? userApi.getList() : Promise.resolve([]),
          hasPermission('role:list') ? roleApi.getList() : Promise.resolve([]),
          hasPermission('auditlog:list') ? auditLogApi.getList(1, 5) : Promise.resolve({ data: [], pagination: { total: 0 } }),
        ]);

        setStats({
          userCount: users.length,
          roleCount: roles.length,
          logCount: logs.pagination?.total || 0,
        });

        setRecentLogs(logs.data || []);
      } catch (error) {
        console.error('加载统计数据失败:', error);
      }
    };

    fetchStats();
  }, []);

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      'login': 'green',
      'logout': 'default',
      'create': 'blue',
      'update': 'orange',
      'delete': 'red',
    };
    return colors[action] || 'default';
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>
        欢迎回来，{user?.name || user?.username}
        <Tag color="blue" style={{ marginLeft: 8 }}>
          {user?.role?.name}
        </Tag>
      </Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Statistic
              title="用户总数"
              value={stats.userCount}
              prefix={<UserOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Statistic
              title="角色总数"
              value={stats.roleCount}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Statistic
              title="操作日志"
              value={stats.logCount}
              prefix={<AuditOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card title="我的权限" style={{ marginTop: 24 }}>
        <List
          grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4, xl: 5, xxl: 6 }}
          dataSource={user?.permissions || []}
          renderItem={(permission) => (
            <List.Item>
              <Card size="small" style={{ textAlign: 'center' }}>
                <SafetyCertificateOutlined style={{ fontSize: 24, color: '#1890ff', marginBottom: 8 }} />
                <div>
                  <Text strong>{permission}</Text>
                </div>
              </Card>
            </List.Item>
          )}
        />
      </Card>

      {recentLogs.length > 0 && (
        <Card title="最近操作" style={{ marginTop: 24 }}>
          <List
            dataSource={recentLogs}
            renderItem={(log) => (
              <List.Item>
                <List.Item.Meta
                  avatar={<AuditOutlined style={{ fontSize: 20, color: '#1890ff' }} />}
                  title={
                    <span>
                      {log.name || log.username} 执行了
                      <Tag color={getActionColor(log.action)} style={{ marginLeft: 8 }}>
                        {log.action}
                      </Tag>
                      操作
                    </span>
                  }
                  description={
                    <span>
                      资源: <Text code>{log.resource}</Text>
                      <Text type="secondary" style={{ marginLeft: 16 }}>
                        {new Date(log.createdAt).toLocaleString('zh-CN')}
                      </Text>
                    </span>
                  }
                />
              </List.Item>
            )}
          />
        </Card>
      )}
    </div>
  );
};

export default Dashboard;
