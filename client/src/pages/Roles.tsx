import React, { useState, useEffect } from 'react';
import { Table, Modal, Form, Input, Space, message, Popconfirm, Tag, Checkbox, Typography, Descriptions, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SettingOutlined } from '@ant-design/icons';
import type { Role, Permission } from '@/types';
import { roleApi, permissionApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { PermissionButton } from '@/components/PermissionButton';

const { Title } = Typography;

const Roles: React.FC = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [permissionModalVisible, setPermissionModalVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);
  const [form] = Form.useForm();
  const { refreshUser } = useAuth();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [rolesData, permissionsData] = await Promise.all([
        roleApi.getList(),
        permissionApi.getList(),
      ]);
      setRoles(rolesData);
      setPermissions(permissionsData);
    } catch (error) {
      message.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const groupedPermissions = permissions.reduce((acc, perm) => {
    if (!acc[perm.resource]) {
      acc[perm.resource] = [];
    }
    acc[perm.resource].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  const handleAdd = () => {
    setEditingRole(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Role) => {
    setEditingRole(record);
    form.setFieldsValue({
      name: record.name,
      description: record.description,
    });
    setModalVisible(true);
  };

  const handlePermissionConfig = (record: Role) => {
    setSelectedRole(record);
    setSelectedPermissions(record.permissions.map(p => p.id));
    setPermissionModalVisible(true);
  };

  const handleDelete = async (id: number) => {
    try {
      await roleApi.delete(id);
      message.success('删除成功');
      fetchData();
    } catch (error: any) {
      message.error(error.response?.data?.error || '删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      if (editingRole) {
        await roleApi.update(editingRole.id, values);
        message.success('更新成功');
      } else {
        await roleApi.create(values);
        message.success('创建成功');
      }
      
      setModalVisible(false);
      fetchData();
    } catch (error: any) {
      if (error.response?.data?.error) {
        message.error(error.response.data.error);
      }
    }
  };

  const handlePermissionSubmit = async () => {
    if (!selectedRole) return;
    
    try {
      await roleApi.update(selectedRole.id, {
        permissionIds: selectedPermissions,
      });
      message.success('权限配置已保存，将实时同步到所有在线用户');
      setPermissionModalVisible(false);
      fetchData();
      await refreshUser();
    } catch (error: any) {
      message.error(error.response?.data?.error || '保存失败');
    }
  };

  const columns = [
    {
      title: '角色名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: '用户数',
      dataIndex: ['_count', 'users'],
      key: 'userCount',
      width: 100,
    },
    {
      title: '权限数量',
      key: 'permissionCount',
      width: 120,
      render: (_: any, record: Role) => record.permissions.length,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Role) => (
        <Space>
          <PermissionButton
            type="link"
            icon={<SettingOutlined />}
            permission="permission:assign"
            onClick={() => handlePermissionConfig(record)}
          >
            权限配置
          </PermissionButton>
          <PermissionButton
            type="link"
            icon={<EditOutlined />}
            permission="role:update"
            onClick={() => handleEdit(record)}
          >
            编辑
          </PermissionButton>
          <Popconfirm
            title="确定要删除这个角色吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
            disabled={record._count.users > 0}
          >
            <PermissionButton
              type="link"
              danger
              icon={<DeleteOutlined />}
              permission="role:delete"
              disabled={record._count.users > 0}
              disabledTip={record._count.users > 0 ? '该角色下还有用户，无法删除' : undefined}
            >
              删除
            </PermissionButton>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>
          <Tag color="blue">提示</Tag>
          权限配置保存后，将通过 WebSocket 实时推送到所有在线用户
        </Title>
        <PermissionButton
          type="primary"
          icon={<PlusOutlined />}
          permission="role:create"
          onClick={handleAdd}
        >
          新增角色
        </PermissionButton>
      </div>

      <Table
        columns={columns}
        dataSource={roles}
        rowKey="id"
        loading={loading}
        expandable={{
          expandedRowRender: (record) => (
            <Descriptions title="权限列表" column={4} size="small">
              {record.permissions.length === 0 ? (
                <Descriptions.Item label="无权限">-</Descriptions.Item>
              ) : (
                record.permissions.map(perm => (
                  <Descriptions.Item 
                    key={perm.id} 
                    label={`${perm.resource}`}
                  >
                    <Tag>
                      {perm.action}
                      {perm.description && ` (${perm.description})`}
                    </Tag>
                  </Descriptions.Item>
                ))
              )}
            </Descriptions>
          ),
        }}
      />

      <Modal
        title={editingRole ? '编辑角色' : '新增角色'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="角色名称"
            rules={[{ required: true, message: '请输入角色名称' }]}
          >
            <Input placeholder="请输入角色名称" />
          </Form.Item>

          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea rows={3} placeholder="请输入角色描述" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`权限配置 - ${selectedRole?.name}`}
        open={permissionModalVisible}
        onOk={handlePermissionSubmit}
        onCancel={() => setPermissionModalVisible(false)}
        width={800}
        okText="保存权限"
      >
        <div style={{ padding: '8px 0' }}>
          <Checkbox
            indeterminate={
              selectedPermissions.length > 0 && 
              selectedPermissions.length < permissions.length
            }
            checked={selectedPermissions.length === permissions.length}
            onChange={(e) => {
              if (e.target.checked) {
                setSelectedPermissions(permissions.map(p => p.id));
              } else {
                setSelectedPermissions([]);
              }
            }}
            style={{ marginBottom: 16 }}
          >
            全选
          </Checkbox>

          {Object.entries(groupedPermissions).map(([resource, perms]) => (
            <Card key={resource} size="small" style={{ marginBottom: 16 }}>
              <Title level={5} style={{ marginBottom: 12 }}>
                资源: {resource}
              </Title>
              <Checkbox.Group
                value={selectedPermissions}
                onChange={(values) => setSelectedPermissions(values as number[])}
              >
                <Space wrap>
                  {perms.map(perm => (
                    <Checkbox key={perm.id} value={perm.id}>
                      <strong>{perm.action}</strong>
                      {perm.description && (
                        <span style={{ color: '#999', marginLeft: 4 }}>
                          ({perm.description})
                        </span>
                      )}
                    </Checkbox>
                  ))}
                </Space>
              </Checkbox.Group>
            </Card>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default Roles;
