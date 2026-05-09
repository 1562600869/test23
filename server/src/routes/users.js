const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../utils/prisma');
const { authenticateToken, requirePermission } = require('../middleware/auth');
const { logAction } = require('../utils/audit');

const router = express.Router();

router.use(authenticateToken);

router.get('/', requirePermission('user:list'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        role: {
          include: {
            permissions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    await logAction(req, 'user', 'list');

    res.json(
      users.map(user => ({
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: {
          id: user.role.id,
          name: user.role.name,
        },
        createdAt: user.createdAt,
      }))
    );
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.post('/', requirePermission('user:create'), async (req, res) => {
  try {
    const { username, password, email, name, roleId } = req.body;

    if (!username || !password || !roleId) {
      return res.status(400).json({ error: '用户名、密码和角色是必填项' });
    }

    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      return res.status(400).json({ error: '用户名已存在' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        email,
        name,
        roleId,
      },
      include: {
        role: true,
      },
    });

    await logAction(req, 'user', 'create', { username, roleId });

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      role: {
        id: user.role.id,
        name: user.role.name,
      },
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('创建用户错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.put('/:id', requirePermission('user:update'), async (req, res) => {
  try {
    const { id } = req.params;
    const { email, name, roleId, password } = req.body;

    const updateData = { email, name, roleId };
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    const user = await prisma.user.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: {
        role: true,
      },
    });

    await logAction(req, 'user', 'update', { userId: parseInt(id) });

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      role: {
        id: user.role.id,
        name: user.role.name,
      },
    });
  } catch (error) {
    console.error('更新用户错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

router.delete('/:id', requirePermission('user:delete'), async (req, res) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: '不能删除自己' });
    }

    await prisma.user.delete({
      where: { id: parseInt(id) },
    });

    await logAction(req, 'user', 'delete', { userId: parseInt(id) });

    res.json({ message: '用户已删除' });
  } catch (error) {
    console.error('删除用户错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
