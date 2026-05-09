const express = require('express');
const prisma = require('../utils/prisma');
const { authenticateToken, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.get('/', requirePermission('permission:list'), async (req, res) => {
  try {
    const permissions = await prisma.permission.findMany({
      orderBy: [
        { resource: 'asc' },
        { action: 'asc' },
      ],
    });

    res.json(permissions);
  } catch (error) {
    console.error('获取权限列表错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.post('/', requirePermission('permission:assign'), async (req, res) => {
  try {
    const { resource, action, description } = req.body;

    if (!resource || !action) {
      return res.status(400).json({ error: '资源和操作是必填项' });
    }

    const permission = await prisma.permission.create({
      data: { resource, action, description },
    });

    res.json(permission);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: '该权限已存在' });
    }
    console.error('创建权限错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.delete('/:id', requirePermission('permission:assign'), async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.permission.delete({
      where: { id: parseInt(id) },
    });

    res.json({ message: '权限已删除' });
  } catch (error) {
    console.error('删除权限错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
