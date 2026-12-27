
/**
 * @file KitchenSocket.js
 * @description Gerencia a comunicação em tempo real do KDS.
 *
 * Cada conexão é vinculada à empresa do usuário autenticado.
 * O cliente não escolhe livremente a sala à qual deseja entrar.
 */

function createKitchenSocket({
  io,
  resolveKitchenIdentity
}) {
  if (!io) {
    throw new Error("Instância do Socket.IO não informada.");
  }

  if (typeof resolveKitchenIdentity !== "function") {
    throw new Error("Resolver de identidade da cozinha inválido.");
  }

  /**
   * Autentica e identifica o usuário antes de conectar.
   */
  io.use(async (socket, next) => {
    try {
      const identity = await resolveKitchenIdentity(socket);

      if (!identity || !identity.companyId) {
        return next(new Error("Acesso não autorizado à cozinha."));
      }

      socket.data.userId = identity.userId;
      socket.data.companyId = identity.companyId;

      next();
    } catch (error) {
      next(new Error("Falha na autenticação do Socket."));
    }
  });

  /**
   * Conecta o usuário à sala exclusiva da empresa.
   */
  io.on("connection", (socket) => {
    const companyId = String(socket.data.companyId);
    const room = `kitchen:company:${companyId}`;

    socket.join(room);

    socket.on("disconnect", () => {
      // O Socket.IO remove automaticamente o socket das salas.
    });
  });

  /**
   * Emite um novo pedido para a cozinha da empresa.
   */
  function emitNewOrder(companyId, pedido) {
    if (!companyId || !pedido) return;

    io.to(`kitchen:company:${companyId}`).emit(
      "kitchen:order:new",
      pedido
    );
  }

  /**
   * Emite atualização de pedido.
   */
  function emitOrderUpdated(companyId, pedido) {
    if (!companyId || !pedido) return;

    io.to(`kitchen:company:${companyId}`).emit(
      "kitchen:order:updated",
      pedido
    );
  }

  /**
   * Emite atualização de item.
   */
  function emitItemUpdated(companyId, data) {
    if (!companyId || !data) return;

    io.to(`kitchen:company:${companyId}`).emit(
      "kitchen:item:updated",
      data
    );
  }

  /**
   * Emite aviso de pedido pronto.
   */
  function emitOrderReady(companyId, pedido) {
    if (!companyId || !pedido) return;

    io.to(`kitchen:company:${companyId}`).emit(
      "kitchen:order:ready",
      pedido
    );
  }

  return {
    emitNewOrder,
    emitOrderUpdated,
    emitItemUpdated,
    emitOrderReady
  };
}

module.exports = createKitchenSocket;
