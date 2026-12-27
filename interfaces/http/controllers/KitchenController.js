
/**
 * @file KitchenController.js
 * @description Controlador HTTP do módulo Kitchen Display System.
 *
 * Responsável por receber requisições, encaminhar operações
 * ao Service e padronizar respostas da API.
 *
 * @module KitchenController
 * @author PraFood
 */

class KitchenController {

  constructor(kitchenService) {
    if (!kitchenService) {
      throw new Error("KitchenService é obrigatório.");
    }

    this.kitchenService = kitchenService;

    // Preserva o contexto de this nas rotas Express.
    this.listarPedidos = this.listarPedidos.bind(this);
    this.buscarPedido = this.buscarPedido.bind(this);
    this.aceitarPedido = this.aceitarPedido.bind(this);
    this.iniciarPreparacao = this.iniciarPreparacao.bind(this);
    this.atualizarItem = this.atualizarItem.bind(this);
    this.finalizarPreparacao = this.finalizarPreparacao.bind(this);
  }

  /**
   * Obtém o identificador do estabelecimento
   * a partir do usuário autenticado.
   */
  obterCompanyId(req) {
    const companyId =
      req.user?.companyId ||
      req.user?.membership?.companyId;

    if (!companyId) {
      const error = new Error(
        "Estabelecimento não identificado na autenticação."
      );

      error.statusCode = 401;
      throw error;
    }

    return String(companyId);
  }

  /**
   * Obtém o identificador do pedido.
   */
  obterPedidoId(req) {
    const pedidoId = req.params.id;

    if (!pedidoId || typeof pedidoId !== "string") {
      const error = new Error("Identificador do pedido inválido.");
      error.statusCode = 400;
      throw error;
    }

    return pedidoId;
  }

  /**
   * Lista pedidos ativos da cozinha.
   * GET /kitchen/orders
   */
  async listarPedidos(req, res) {
    try {
      const companyId = this.obterCompanyId(req);

      const pedidos =
        await this.kitchenService.listarPedidos(companyId);

      return res.status(200).json({
        success: true,
        message: "Pedidos da cozinha listados com sucesso.",
        total: pedidos.length,
        data: pedidos
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Busca detalhes de um pedido.
   * GET /kitchen/orders/:id
   */
  async buscarPedido(req, res) {
    try {
      const companyId = this.obterCompanyId(req);
      const pedidoId = this.obterPedidoId(req);

      const pedido =
        await this.kitchenService.buscarPedido(
          companyId,
          pedidoId
        );

      return res.status(200).json({
        success: true,
        message: "Pedido encontrado com sucesso.",
        data: pedido
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Aceita um pedido.
   * PATCH /kitchen/orders/:id/accept
   */
  async aceitarPedido(req, res) {
    try {
      const companyId = this.obterCompanyId(req);
      const pedidoId = this.obterPedidoId(req);

      const pedido =
        await this.kitchenService.aceitarPedido(
          companyId,
          pedidoId
        );

      return res.status(200).json({
        success: true,
        message: "Pedido aceito pela cozinha.",
        data: pedido
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Inicia a preparação.
   * PATCH /kitchen/orders/:id/start
   */
  async iniciarPreparacao(req, res) {
    try {
      const companyId = this.obterCompanyId(req);
      const pedidoId = this.obterPedidoId(req);

      const pedido =
        await this.kitchenService.iniciarPreparacao(
          companyId,
          pedidoId
        );

      return res.status(200).json({
        success: true,
        message: "Preparação iniciada com sucesso.",
        data: pedido
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Atualiza um produto individual.
   * PATCH /kitchen/orders/:id/items/:itemId
   */
  async atualizarItem(req, res) {
    try {
      const companyId = this.obterCompanyId(req);
      const pedidoId = this.obterPedidoId(req);

      const { itemId } = req.params;
      const { kitchenStatus } = req.body || {};

      if (!itemId) {
        return res.status(400).json({
          success: false,
          message: "Identificador do produto obrigatório."
        });
      }

      if (!kitchenStatus) {
        return res.status(400).json({
          success: false,
          message: "Status do produto obrigatório."
        });
      }

      const pedido =
        await this.kitchenService.atualizarItem(
          companyId,
          pedidoId,
          itemId,
          kitchenStatus
        );

      return res.status(200).json({
        success: true,
        message: "Produto atualizado com sucesso.",
        data: pedido
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Finaliza a preparação do pedido.
   * PATCH /kitchen/orders/:id/ready
   */
  async finalizarPreparacao(req, res) {
    try {
      const companyId = this.obterCompanyId(req);
      const pedidoId = this.obterPedidoId(req);

      const pedido =
        await this.kitchenService.finalizarPreparacao(
          companyId,
          pedidoId
        );

      return res.status(200).json({
        success: true,
        message: "Pedido pronto para a próxima etapa.",
        data: pedido
      });

    } catch (error) {
      return this.tratarErro(res, error);
    }
  }

  /**
   * Padroniza erros HTTP.
   */
  tratarErro(res, error) {
    const statusCode = error.statusCode || 500;

    if (statusCode >= 500) {
      console.error("[KITCHEN ERROR]", error);
    }

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode >= 500
          ? "Erro interno ao processar operação da cozinha."
          : error.message
    });
  }
}

module.exports = KitchenController;
