// Promptfoo 0.128.0 view calls httpServer.listen(port, callback) without a host.
// Restrict this CLI process to a loopback listener. Fail closed on API changes.
const { Server } = require('node:net');
const listen = Server.prototype.listen;
Server.prototype.listen = function (port, callback) {
  if (!Number.isInteger(port) || typeof callback !== 'function' || arguments.length !== 2) {
    throw new Error('Unexpected listen signature. Recheck the local viewer before starting.');
  }
  return listen.call(this, port, '127.0.0.1', callback);
};
