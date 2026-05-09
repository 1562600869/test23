# RBAC 权限管理系统

基于角色的访问控制（Role-Based Access Control）完整权限管理系统。

## 技术栈

### 后端
- Node.js + Express
- Prisma ORM
- PostgreSQL 数据库
- JWT 认证
- Socket.IO (WebSocket 实时推送)

### 前端
- React 18 + TypeScript
- Vite
- Ant Design 5
- React Router 6
- Socket.IO Client

## 功能特性

1. **用户→角色→权限（资源:操作）三级关联数据模型**
2. **JWT 中间件根据 permissions 字段拦截无权限请求返回 403**
3. **前端登录后动态渲染菜单和路由，无权限路由跳 403 页**
4. **`<PermissionButton permission="user:delete">` 组件，无权限时禁用并 Tooltip 提示**
5. **管理员在线配置角色权限矩阵，保存后 WebSocket 推送变更实时生效**
6. **操作审计日志：记录操作人、时间、资源、动作，前端分页展示**

## 快速开始

### 前置要求

- Node.js >= 18
- PostgreSQL 数据库
- npm 或 yarn

### 1. 数据库准备

确保 PostgreSQL 服务已启动，并创建数据库：

```sql
CREATE DATABASE rbac_db;
```

默认数据库连接配置在 `server/.env` 中：
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rbac_db?schema=public"
```

### 2. 安装后端依赖

```bash
cd server
npm install
```

### 3. 初始化数据库

```bash
# 生成 Prisma Client
npx prisma generate

# 执行数据库迁移
npx prisma migrate dev --name init

# 填充初始数据
npm run prisma:seed
```

种子数据会创建以下测试账号：
- 超级管理员: `admin` / `admin123`
- 管理员: `manager` / `manager123`
- 普通用户: `user` / `user123`

### 4. 启动后端服务

```bash
npm run dev
```

后端服务将运行在 http://localhost:3001

### 5. 安装前端依赖

```bash
cd ../client
npm install
```

### 6. 启动前端服务

```bash
npm run dev
```

前端服务将运行在 http://localhost:3000

## 项目结构

```
.
├── server/                 # 后端服务
│   ├── prisma/
│   │   ├── schema.prisma   # 数据模型定义
│   │   └── seed.js         # 种子数据
│   ├── src/
│   │   ├── middleware/
│   │   │   └── auth.js     # JWT 认证和权限中间件
│   │   ├── routes/
│   │   │   ├── auth.js     # 认证路由
│   │   │   ├── users.js    # 用户管理路由
│   │   │   ├── roles.js    # 角色管理路由
│   │   │   ├── permissions.js  # 权限路由
│   │   │   └── auditlogs.js    # 审计日志路由
│   │   ├── utils/
│   │   │   ├── prisma.js   # Prisma 客户端
│   │   │   ├── wsManager.js    # WebSocket 管理
│   │   │   └── audit.js    # 审计日志工具
│   │   └── index.js        # 应用入口
│   ├── .env                # 环境变量
│   └── package.json
│
└── client/                 # 前端应用
    ├── src/
    │   ├── components/
    │   │   ├── PermissionButton.tsx  # 权限按钮组件
    │   │   └── ProtectedRoute.tsx    # 路由守卫
    │   ├── context/
    │   │   └── AuthContext.tsx       # 认证上下文
    │   ├── layouts/
    │   │   └── MainLayout.tsx        # 主布局（含动态菜单）
    │   ├── pages/
    │   │   ├── Login.tsx     # 登录页
    │   │   ├── Dashboard.tsx # 仪表盘
    │   │   ├── Users.tsx     # 用户管理
    │   │   ├── Roles.tsx     # 角色权限矩阵
    │   │   ├── AuditLogs.tsx # 审计日志
    │   │   └── Forbidden.tsx # 403 页面
    │   ├── router/
    │   │   └── index.tsx     # 路由配置
    │   ├── services/
    │   │   └── api.ts        # API 服务
    │   ├── types/
    │   │   └── index.ts      # 类型定义
    │   ├── main.tsx          # 应用入口
    │   └── index.css
    ├── vite.config.ts
    ├── tsconfig.json
    └── package.json
```

## 权限设计

### 权限格式
权限采用 `资源:操作` 的格式：
- `user:list` - 查看用户列表
- `user:create` - 创建用户
- `user:update` - 更新用户
- `user:delete` - 删除用户
- `role:list` - 查看角色列表
- `role:create` - 创建角色
- `role:update` - 更新角色
- `role:delete` - 删除角色
- `permission:list` - 查看权限列表
- `permission:assign` - 分配权限
- `auditlog:list` - 查看审计日志

### 角色权限
- **超级管理员**: 拥有所有权限
- **管理员**: `user:list`, `user:create`, `user:update`, `auditlog:list`
- **普通用户**: `user:list`, `auditlog:list`

## 核心实现

### 1. 后端权限拦截
```javascript
// middleware/auth.js
function requirePermission(requiredPermission) {
  return (req, res, next) => {
    const userPermissions = req.user.permissions || [];
    if (!userPermissions.includes(requiredPermission)) {
      return res.status(403).json({ error: '权限不足' });
    }
    next();
  };
}
```

### 2. 前端路由守卫
```typescript
// components/ProtectedRoute.tsx
export const ProtectedRoute: React.FC<{ children, permission? }> = ({ 
  children, 
  permission 
}) => {
  const { user, loading, hasPermission } = useAuth();
  
  if (!user) return <Navigate to="/login" />;
  if (permission && !hasPermission(permission)) return <Navigate to="/403" />;
  
  return <>{children}</>;
};
```

### 3. 权限按钮组件
```typescript
// components/PermissionButton.tsx
export const PermissionButton = ({ permission, disabledTip, children, ...rest }) => {
  const { hasPermission } = useAuth();
  const hasAccess = hasPermission(permission);

  if (!hasAccess) {
    return (
      <Tooltip title={disabledTip}>
        <Button {...rest} disabled>
          {children}
        </Button>
      </Tooltip>
    );
  }

  return <Button {...rest}>{children}</Button>;
};
```

### 4. WebSocket 实时推送
权限变更时，后端广播通知：
```javascript
// utils/wsManager.js
function broadcastPermissionsChange() {
  io.emit('permissions:changed');
}
```

前端监听并刷新用户权限：
```typescript
// context/AuthContext.tsx
socket.on('permissions:changed', async () => {
  const freshUser = await authApi.getCurrentUser();
  setUser(freshUser);
});
```

## API 端点

### 认证
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息
- `POST /api/auth/logout` - 用户登出

### 用户管理
- `GET /api/users` - 获取用户列表 (需 `user:list` 权限)
- `POST /api/users` - 创建用户 (需 `user:create` 权限)
- `PUT /api/users/:id` - 更新用户 (需 `user:update` 权限)
- `DELETE /api/users/:id` - 删除用户 (需 `user:delete` 权限)

### 角色管理
- `GET /api/roles` - 获取角色列表 (需 `role:list` 权限)
- `POST /api/roles` - 创建角色 (需 `role:create` 权限)
- `PUT /api/roles/:id` - 更新角色 (需 `role:update` 权限)
- `DELETE /api/roles/:id` - 删除角色 (需 `role:delete` 权限)

### 权限管理
- `GET /api/permissions` - 获取权限列表 (需 `permission:list` 权限)
- `POST /api/permissions` - 创建权限 (需 `permission:assign` 权限)

### 审计日志
- `GET /api/audit-logs` - 获取审计日志 (需 `auditlog:list` 权限)

## 测试流程

1. 用 `admin` / `admin123` 登录
2. 查看用户管理、角色管理、审计日志所有功能
3. 打开角色管理，修改普通用户的权限（如添加 `user:create`）
4. 用另一浏览器用 `user` / `user123` 登录
5. 在管理员窗口保存权限变更
6. 观察用户窗口是否实时收到权限更新通知
7. 查看审计日志，验证操作已被记录

## 许可证

MIT
