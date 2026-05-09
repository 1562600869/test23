import React, { useState, useEffect } from 'react';
import { Table, Tag, Descriptions } from 'antd';
import type { AuditLog } from '@/types';
import { auditLogApi } from '@/services/api';

const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const fetchData = async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await auditLogApi.getList(page, pageSize);
      setLogs(result.data);
      setPagination({
        current: result.pagination.page,
        pageSize: result.pagination.pageSize,
        total: result.pagination.total,
      });
    } catch (error) {
      console.error('加载审计日志失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      'login': 'green',
      'logout': 'default',
      'create': 'blue',
      'update': 'orange',
      'delete': 'red',
      'list': 'cyan',
      'assign': 'purple',
    };
    return colors[action] || 'default';
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 60,
    },
    {
      title: '操作人',
      key: 'operator',
      render: (_: any, record: AuditLog) => (
        <span>
          {record.name || record.username}
          {record.username && record.name && (
            <span style={{ color: '#999' }}> ({record.username})</span>
          )}
        </span>
      ),
    },
    {
      title: '资源',
      dataIndex: 'resource',
      key: 'resource',
      width: 120,
    },
    {
      title: '动作',
      dataIndex: 'action',
      key: 'action',
      width: 100,
      render: (action: string) => (
        <Tag color={getActionColor(action)}>{action}</Tag>
      ),
    },
    {
      title: '详情',
      dataIndex: 'details',
      key: 'details',
      render: (details: any) => {
        if (!details) return '-';
        return (
          <pre style={{ 
            margin: 0, 
            padding: 8, 
            background: '#f5f5f5',
            borderRadius: 4,
            fontSize: 12,
            overflow: 'auto',
            maxHeight: 80,
          }}>
            {JSON.stringify(details, null, 2)}
          </pre>
        );
      },
    },
    {
      title: 'IP 地址',
      dataIndex: 'ip',
      key: 'ip',
      width: 140,
    },
    {
      title: '操作时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (text: string) => new Date(text).toLocaleString('zh-CN'),
    },
  ];

  return (
    <div>
      <Descriptions 
        title="审计日志说明" 
        bordered 
        size="small" 
        style={{ marginBottom: 16 }}
        column={1}
      >
        <Descriptions.Item label="说明">
          系统会自动记录所有用户的关键操作，包括登录、登出、创建、更新、删除等操作。
          日志包含操作人、操作时间、操作资源、操作动作和详细信息。
        </Descriptions.Item>
      </Descriptions>

      <Table
        columns={columns}
        dataSource={logs}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `共 ${total} 条记录`,
          onChange: (page, pageSize) => fetchData(page, pageSize),
        }}
      />
    </div>
  );
};

export default AuditLogs;
