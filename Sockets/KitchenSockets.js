
"use strict";

/**
 * @file KitchenSocket.js
 * @description Gerencia os eventos em tempo real do KDS.
 *
 * Utiliza o namespace /kitchen para não interferir
 * no Socket.IO utilizado pelo agente de impressão.
 */

function createKitchenSocket({
  io,
  resolveKitchenIdentity
}) {
  if (!io) {
    throw new Error("Instância do Socket.IO não informada.");
  }

  if (typeof resolveKitchenIdentity !== "function") {
    throw new Error("Resolver de identidade inválido.");
  }

  // Namespace exclusivo da cozinha.
  const kitchen = io.of("/kitchen");

  /**
   * Autenticação antes de permitir a conexão.
   */
  kitchen.use(async (socket, next) => {
    try {
      const identity = await resolveKitchenIdentity(socket);

      if (!identity || !identity.companyId || !identity.userId) {
        return next(new Error("Acesso não autorizado à cozinha."));
      }

      socket.data.userId = String(identity.userId);
      socket.data.companyId = String(identity.companyId);
      socket.data.role = identity.role;

      return next();
    } catch (error) {
      return next(new Error("Falha na autenticação da cozinha."));
    }
  });

  /**
   * Conexão autenticada.
   */
  kitchen.on("connection", (socket) => {
    const companyId = socket.data.companyId;

    const room = `kitchen:company:${companyId}`;

    socket.join(room);

    console.log(
      `[KDS] Usuário ${socket.data.userId} conectado à cozinha da empresa ${companyId}.`
    );

    socket.on("disconnect", (reason) => {
      console.log(`[KDS] Conexão encerrada: ${reason}`);
    });
  });

  /**
   * Emite novo pedido.
   */
  function emitNewOrder(companyId, pedido) {
    if (!companyId || !pedido) return;

    kitchen.to(`kitchen:company:${companyId}`).emit(
      "kitchen:order:new",
      pedido
    );
  }

  /**
   * Emite atualização de pedido.
   */
  function emitOrderUpdated(companyId, pedido) {
    if (!companyId || !pedido) return;

    kitchen.to(`kitchen:company:${companyId}`).emit(
      "kitchen:order:updated",
      pedido
    );
  }

  /**
   * Emite atualização de item.
   */
  function emitItemUpdated(companyId, data) {
    if (!companyId || !data) return;

    kitchen.to(`kitchen:company:${companyId}`).emit(
      "kitchen:item:updated",
      data
    );
  }

  /**
   * Emite pedido pronto.
   */
  function emitOrderReady(companyId, pedido) {
    if (!companyId || !pedido) return;

    kitchen.to(`kitchen:company:${companyId}`).emit(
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
