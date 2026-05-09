const express = require('express');
const prisma = require('../utils/prisma');
const { authenticateToken, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.get('/', requirePermission('auditlog:list'), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 10;
    const skip = (page - 1) * pageSize;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        include: {
          user: {
            select: {
              id: true,
              username: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.auditLog.count(),
    ]);

    res.json({
      data: logs.map(log => ({
        id: log.id,
        userId: log.userId,
        username: log.user?.username,
        name: log.user?.name,
        resource: log.resource,
        action: log.action,
        details: log.details ? JSON.parse(log.details) : null,
        ip: log.ip,
        createdAt: log.createdAt,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('获取审计日志错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

module.exports = router;
