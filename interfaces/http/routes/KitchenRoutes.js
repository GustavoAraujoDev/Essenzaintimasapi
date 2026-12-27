
const express = require("express");

/**
 * @file KitchenRoutes.js
 * @description Define as rotas da cozinha (KDS).
 *
 * Todas as rotas exigem autenticação.
 * O middleware de autorização pode restringir o acesso
 * aos usuários que possuem permissão para operar a cozinha.
 *
 * @param {Object} dependencies
 * @param {Object} dependencies.kitchenController
 * @param {Function} dependencies.authMiddleware
 * @param {Function} [dependencies.authorizationMiddleware]
 * @returns {import("express").Router}
 */

function createKitchenRoutes({
  kitchenController,
  authMiddleware,
  authorizationMiddleware
}) {
  if (!kitchenController) {
    throw new Error("KitchenController não foi informado.");
  }

  if (typeof authMiddleware !== "function") {
    throw new Error("Middleware de autenticação inválido.");
  }

  if (
    authorizationMiddleware !== undefined &&
    typeof authorizationMiddleware !== "function"
  ) {
    throw new Error("Middleware de autorização inválido.");
  }

  const router = express.Router();

  // Proteção de todas as rotas da cozinha.
  router.use(authMiddleware);

  // Restrição opcional por perfil/permissão.
  if (authorizationMiddleware) {
    router.use(authorizationMiddleware);
  }

  /**
   * Lista os pedidos disponíveis para a cozinha.
   * GET /kitchen/orders
   */
  router.get(
    "/orders",
    kitchenController.listarPedidos
  );

  /**
   * Busca os detalhes de um pedido.
   * GET /kitchen/orders/:id
   */
  router.get(
    "/orders/:id",
    kitchenController.buscarPedido
  );

  /**
   * Aceita um pedido.
   * PATCH /kitchen/orders/:id/accept
   */
  router.patch(
    "/orders/:id/accept",
    kitchenController.aceitarPedido
  );

  /**
   * Inicia a preparação de um pedido.
   * PATCH /kitchen/orders/:id/start
   */
  router.patch(
    "/orders/:id/start",
    kitchenController.iniciarPreparacao
  );

  /**
   * Atualiza o status de um item.
   * PATCH /kitchen/orders/:id/items/:itemId
   */
  router.patch(
    "/orders/:id/items/:itemId",
    kitchenController.atualizarItem
  );

  /**
   * Finaliza a preparação do pedido.
   * PATCH /kitchen/orders/:id/ready
   */
  router.patch(
    "/orders/:id/ready",
    kitchenController.finalizarPreparacao
  );

  return router;
}

module.exports = createKitchenRoutes;
