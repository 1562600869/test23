const express = require('express');
const prisma = require('../utils/prisma');
const { authenticateToken, requirePermission } = require('../middleware/auth');
const { logAction } = require('../utils/audit');
const { broadcastPermissionsChange } = require('../utils/wsManager');

const router = express.Router();

router.use(authenticateToken);

router.get('/', requirePermission('role:list'), async (req, res) => {
  try {
    const roles = await prisma.role.findMany({
      include: {
        permissions: true,
        _count: {
          select: { users: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    await logAction(req, 'role', 'list');

    res.json(roles);
  } catch (error) {
    console.error('获取角色列表错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.post('/', requirePermission('role:create'), async (req, res) => {
  try {
    const { name, description, permissionIds = [] } = req.body;

    if (!name) {
      return res.status(400).json({ error: '角色名称是必填项' });
    }

    const existingRole = await prisma.role.findUnique({ where: { name } });
    if (existingRole) {
      return res.status(400).json({ error: '角色名称已存在' });
    }

    const role = await prisma.role.create({
      data: {
        name,
        description,
        permissions: {
          connect: permissionIds.map(id => ({ id })),
        },
      },
      include: {
        permissions: true,
      },
    });

    await logAction(req, 'role', 'create', { roleName: name, permissionIds });
    broadcastPermissionsChange();

    res.json(role);
  } catch (error) {
    console.error('创建角色错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.put('/:id', requirePermission('role:update'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissionIds } = req.body;

    const updateData = { name, description };
    if (permissionIds !== undefined) {
      updateData.permissions = {
        set: permissionIds.map(id => ({ id })),
      };
    }

    const role = await prisma.role.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: {
        permissions: true,
      },
    });

    await logAction(req, 'role', 'update', { roleId: parseInt(id), permissionIds });
    broadcastPermissionsChange();

    res.json(role);
  } catch (error) {
    console.error('更新角色错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.delete('/:id', requirePermission('role:delete'), async (req, res) => {
  try {
    const { id } = req.params;

    const usersWithRole = await prisma.user.count({
      where: { roleId: parseInt(id) },
    });

    if (usersWithRole > 0) {
      return res.status(400).json({ error: '该角色下还有用户，无法删除' });
    }

    await prisma.role.delete({
      where: { id: parseInt(id) },
    });

    await logAction(req, 'role', 'delete', { roleId: parseInt(id) });
    broadcastPermissionsChange();

    res.json({ message: '角色已删除' });
  } catch (error) {
    console.error('删除角色错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
