const prisma = require('./prisma');

async function logAction(req, resource, action, details = null) {
  try {
    const userId = req.user?.id;
    const ip = req.ip || req.connection.remoteAddress;
    
    if (userId) {
      await prisma.auditLog.create({
        data: {
          userId,
          resource,
          action,
          details: details ? JSON.stringify(details) : null,
          ip,
        },
      });
    }
  } catch (error) {
    console.error('记录审计日志失败:', error);
  }
}

module.exports = {
  logAction,
};
