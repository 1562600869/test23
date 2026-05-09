let io = null;

function initWebSocket(ioInstance) {
  io = ioInstance;
  
  io.on('connection', (socket) => {
    console.log('WebSocket 客户端已连接:', socket.id);
    
    socket.on('disconnect', () => {
      console.log('WebSocket 客户端已断开:', socket.id);
    });
  });
}

function broadcastPermissionsChange() {
  if (io) {
    io.emit('permissions:changed');
    console.log('已广播权限变更事件');
  }
}

module.exports = {
  initWebSocket,
  broadcastPermissionsChange,
};
