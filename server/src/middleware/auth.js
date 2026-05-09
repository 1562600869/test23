const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');

function detectAction(req) {
  const method = req.method;
  const path = req.path;
  
  if (path.includes('/api/auth/login')) {
    return { resource: 'auth', action: 'login' };
  }
  if (path.includes('/api/auth/logout')) {
    return { resource: 'auth', action: 'logout' };
  }
  if (path.includes('/api/auth/me')) {
    return { resource: 'auth', action: 'get', skip: true };
  }
  
  const hasId = /\/\d+$/.test(path);
  const isList = !hasId && method === 'GET';
  const isCreate = method === 'POST';
  const isUpdate = method === 'PUT' || method === 'PATCH';
  const isDelete = method === 'DELETE';
  
  if (path.includes('/api/users')) {
    if (isList) return { resource: 'user', action: 'list' };
    if (isCreate) return { resource: 'user', action: 'create' };
    if (isUpdate) return { resource: 'user', action: 'update' };
    if (isDelete) return { resource: 'user', action: 'delete' };
  }
  
  if (path.includes('/api/roles')) {
    if (isList) return { resource: 'role', action: 'list' };
    if (isCreate) return { resource: 'role', action: 'create' };
    if (isUpdate) return { resource: 'role', action: 'update' };
    if (isDelete) return { resource: 'role', action: 'delete' };
  }
  
  if (path.includes('/api/permissions')) {
    if (isList) return { resource: 'permission', action: 'list' };
    if (isCreate || isDelete) return { resource: 'permission', action: 'assign' };
  }
  
  if (path.includes('/api/audit-logs')) {
    if (isList) return { resource: 'auditlog', action: 'list' };
  }
  
  return null;
}

function setupAuditLogging(req, res, userId) {
  const actionInfo = detectAction(req);
  
  if (!actionInfo || actionInfo.skip) {
    return;
  }
  
  req._startTime = Date.now();
  req._auditData = {
    userId,
    resource: actionInfo.resource,
    action: actionInfo.action,
  };
  
  let responseData = null;
  const originalJson = res.json;
  
  res.json = function(data) {
    responseData = data;
    return originalJson.call(this, data);
  };
  
  res.on('finish', async () => {
    try {
      const statusCode = res.statusCode;
      
      let details = {};
      
      if (req.method !== 'GET' && Object.keys(req.body).length > 0) {
        const { password, ...safeBody } = req.body;
        details.request = safeBody;
      }
      
      if (req.params && Object.keys(req.params).length > 0) {
        details.params = req.params;
      }
      
      if (req.query && Object.keys(req.query).length > 0) {
        details.query = req.query;
      }
      
      if (statusCode >= 400 && responseData?.error) {
        details.error = responseData.error;
      }
      
      details.statusCode = statusCode;
      details.duration = Date.now() - req._startTime;
      
      const ip = req.ip || 
                 (req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : null) || 
                 req.headers['x-real-ip'] ||
                 (req.connection ? req.connection.remoteAddress : null) ||
                 (req.socket ? req.socket.remoteAddress : null);
      
      await prisma.auditLog.create({
        data: {
          userId: req._auditData.userId,
          resource: req._auditData.resource,
          action: req._auditData.action,
          details: Object.keys(details).length > 0 ? JSON.stringify(details) : null,
          ip,
        },
      });
    } catch (error) {
      console.error('审计日志记录失败:', error.message);
    }
  });
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: '未提供认证令牌' });
  }

  jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(401).json({ error: '令牌无效或已过期' });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: {
          role: {
            include: {
              permissions: true,
            },
          },
        },
      });

      if (!user) {
        return res.status(401).json({ error: '用户不存在' });
      }

      req.user = {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: {
          id: user.role.id,
          name: user.role.name,
        },
        permissions: user.role.permissions.map(p => `${p.resource}:${p.action}`),
      };
      
      setupAuditLogging(req, res, user.id);

      next();
    } catch (error) {
      console.error('认证错误:', error);
      return res.status(500).json({ error: '服务器错误' });
    }
  });
}

function requirePermission(requiredPermission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: '未认证' });
    }

    const userPermissions = req.user.permissions || [];
    const hasPermission = userPermissions.includes(requiredPermission);

    if (!hasPermission) {
      return res.status(403).json({ 
        error: '权限不足',
        requiredPermission,
        userPermissions,
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  requirePermission,
  setupAuditLogging,
};
