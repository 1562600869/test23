const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // 1. 创建权限
  const permissions = [
    { resource: 'user', action: 'list', description: '查看用户列表' },
    { resource: 'user', action: 'create', description: '创建用户' },
    { resource: 'user', action: 'update', description: '更新用户' },
    { resource: 'user', action: 'delete', description: '删除用户' },
    { resource: 'role', action: 'list', description: '查看角色列表' },
    { resource: 'role', action: 'create', description: '创建角色' },
    { resource: 'role', action: 'update', description: '更新角色' },
    { resource: 'role', action: 'delete', description: '删除角色' },
    { resource: 'permission', action: 'list', description: '查看权限列表' },
    { resource: 'permission', action: 'assign', description: '分配权限' },
    { resource: 'auditlog', action: 'list', description: '查看审计日志' },
  ];

  const createdPermissions = [];
  for (const perm of permissions) {
    const p = await prisma.permission.upsert({
      where: { resource_action: { resource: perm.resource, action: perm.action } },
      update: { description: perm.description },
      create: perm,
    });
    createdPermissions.push(p);
  }

  console.log('✓ 权限创建完成');

  // 2. 创建角色
  // 超级管理员 - 拥有所有权限
  const adminRole = await prisma.role.upsert({
    where: { name: '超级管理员' },
    update: { description: '系统超级管理员，拥有所有权限' },
    create: {
      name: '超级管理员',
      description: '系统超级管理员，拥有所有权限',
      permissions: {
        connect: createdPermissions.map(p => ({ id: p.id })),
      },
    },
  });

  // 普通管理员 - 部分权限
  const managerRole = await prisma.role.upsert({
    where: { name: '管理员' },
    update: { description: '普通管理员，可以管理用户和查看日志' },
    create: {
      name: '管理员',
      description: '普通管理员，可以管理用户和查看日志',
      permissions: {
        connect: createdPermissions
          .filter(p => ['user:list', 'user:create', 'user:update', 'auditlog:list'].includes(`${p.resource}:${p.action}`))
          .map(p => ({ id: p.id })),
      },
    },
  });

  // 普通用户
  const userRole = await prisma.role.upsert({
    where: { name: '普通用户' },
    update: { description: '普通用户，仅有查看权限' },
    create: {
      name: '普通用户',
      description: '普通用户，仅有查看权限',
      permissions: {
        connect: createdPermissions
          .filter(p => ['user:list', 'auditlog:list'].includes(`${p.resource}:${p.action}`))
          .map(p => ({ id: p.id })),
      },
    },
  });

  console.log('✓ 角色创建完成');

  // 3. 创建用户
  const hashedAdminPassword = await bcrypt.hash('admin123', 10);
  const hashedManagerPassword = await bcrypt.hash('manager123', 10);
  const hashedUserPassword = await bcrypt.hash('user123', 10);

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: { password: hashedAdminPassword },
    create: {
      username: 'admin',
      password: hashedAdminPassword,
      email: 'admin@example.com',
      name: '系统管理员',
      roleId: adminRole.id,
    },
  });

  await prisma.user.upsert({
    where: { username: 'manager' },
    update: { password: hashedManagerPassword },
    create: {
      username: 'manager',
      password: hashedManagerPassword,
      email: 'manager@example.com',
      name: '张三',
      roleId: managerRole.id,
    },
  });

  await prisma.user.upsert({
    where: { username: 'user' },
    update: { password: hashedUserPassword },
    create: {
      username: 'user',
      password: hashedUserPassword,
      email: 'user@example.com',
      name: '李四',
      roleId: userRole.id,
    },
  });

  console.log('✓ 用户创建完成');
  console.log('\n=== 初始登录账号 ===');
  console.log('超级管理员: admin / admin123');
  console.log('管理员: manager / manager123');
  console.log('普通用户: user / user123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
