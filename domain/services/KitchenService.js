
/**
 * @file KitchenService.js
 * @description Centraliza as regras de negócio do módulo
 * Kitchen Display System (KDS) do PraFood.
 *
 * Responsabilidades:
 * - Gerenciar o fluxo operacional dos pedidos.
 * - Controlar a preparação individual dos produtos.
 * - Validar transições de status.
 * - Identificar automaticamente pedidos concluídos.
 * - Garantir isolamento por estabelecimento.
 *
 * @module KitchenService
 * @author PraFood
 */

const KitchenValidator = require("../../apllication/validators/KitchenValidator");

class KitchenService {

  constructor(pedidoRepository) {
    if (!pedidoRepository) {
      throw new Error("PedidoRepository é obrigatório.");
    }

    this.pedidoRepository = pedidoRepository;
  }

  /**
   * Cria erros padronizados para a camada HTTP.
   */
  criarErro(mensagem, statusCode = 400) {
    const error = new Error(mensagem);
    error.statusCode = statusCode;
    return error;
  }

  /**
   * Valida os identificadores da operação.
   */
  validarIdentificadores(companyId, pedidoId) {
    if (!companyId || !pedidoId) {
      throw this.criarErro(
        "Identificadores do estabelecimento e pedido são obrigatórios."
      );
    }
  }

  /**
   * Lista pedidos ativos da cozinha.
   */
  async listarPedidos(companyId) {
    if (!companyId) {
      throw this.criarErro("Estabelecimento não identificado.", 401);
    }

    return await this.pedidoRepository.listarPedidosCozinha(companyId);
  }

  /**
   * Busca detalhes de um pedido.
   */
  async buscarPedido(companyId, pedidoId) {
    this.validarIdentificadores(companyId, pedidoId);

    const pedido = await this.pedidoRepository.buscarPedidoCozinha(
      companyId,
      pedidoId
    );

    if (!pedido) {
      throw this.criarErro("Pedido não encontrado.", 404);
    }

    return pedido;
  }

  /**
   * Aceita um novo pedido na cozinha.
   */
  async aceitarPedido(companyId, pedidoId) {
    const pedido = await this.buscarPedido(companyId, pedidoId);

    if (
      !KitchenValidator.validateTransition(
        pedido.status,
        "CONFIRMED"
      )
    ) {
      throw this.criarErro(
        "Não é possível aceitar este pedido no status atual."
      );
    }

    const atualizado =
      await this.pedidoRepository.atualizarStatusCozinha(
        companyId,
        pedidoId,
        pedido.status,
        "CONFIRMED"
      );

    if (!atualizado) {
      throw this.criarErro(
        "O pedido foi alterado por outro operador. Atualize a tela.",
        409
      );
    }

    return atualizado;
  }

  /**
   * Inicia a preparação de um pedido.
   */
  async iniciarPreparacao(companyId, pedidoId) {
    const pedido = await this.buscarPedido(companyId, pedidoId);

    if (
      !KitchenValidator.validateTransition(
        pedido.status,
        "PREPARING"
      )
    ) {
      throw this.criarErro(
        "O pedido não pode iniciar a preparação."
      );
    }

    const atualizado =
      await this.pedidoRepository.atualizarStatusCozinha(
        companyId,
        pedidoId,
        pedido.status,
        "PREPARING"
      );

    if (!atualizado) {
      throw this.criarErro(
        "Conflito ao iniciar a preparação. Atualize a tela.",
        409
      );
    }

    return atualizado;
  }

  /**
   * Atualiza o status individual de um produto.
   *
   * @param {string} companyId
   * @param {string} pedidoId
   * @param {string} itemId
   * @param {string} novoStatus
   */
  async atualizarItem(
    companyId,
    pedidoId,
    itemId,
    novoStatus
  ) {
    this.validarIdentificadores(companyId, pedidoId);

    if (!itemId) {
      throw this.criarErro("Identificador do produto obrigatório.");
    }

    if (!KitchenValidator.validateItemStatus(novoStatus)) {
      throw this.criarErro("Status do produto inválido.");
    }

    const pedido = await this.buscarPedido(companyId, pedidoId);

    if (!["CONFIRMED", "PREPARING"].includes(pedido.status)) {
      throw this.criarErro(
        "O pedido não está disponível para preparação."
      );
    }

    const item = pedido.itens.find(
      (produto) => produto._id.toString() === itemId
    );

    if (!item) {
      throw this.criarErro("Produto não encontrado no pedido.", 404);
    }

    // Compatibilidade com pedidos antigos.
    const statusAtual = item.kitchenStatus || "PENDING";

    if (
      !KitchenValidator.validateItemTransition(
        statusAtual,
        novoStatus
      )
    ) {
      throw this.criarErro(
        `Transição inválida: ${statusAtual} para ${novoStatus}.`
      );
    }

    // O pedido precisa entrar em PREPARING antes
    // de iniciar a produção individual dos produtos.
    if (pedido.status === "CONFIRMED") {
      const iniciado =
        await this.pedidoRepository.atualizarStatusCozinha(
          companyId,
          pedidoId,
          "CONFIRMED",
          "PREPARING"
        );

      if (!iniciado) {
        throw this.criarErro(
          "Conflito ao iniciar o pedido. Atualize a tela.",
          409
        );
      }
    }

    const atualizado =
      await this.pedidoRepository.atualizarItemCozinha(
        companyId,
        pedidoId,
        itemId,
        item.kitchenStatus || null,
        novoStatus
      );

    if (!atualizado) {
      throw this.criarErro(
        "O produto foi alterado por outro operador. Atualize a tela.",
        409
      );
    }

    // A conclusão do pedido depende de todos os produtos.
    if (
      atualizado.itens.length > 0 &&
      atualizado.itens.every(
        (produto) => produto.kitchenStatus === "READY"
      )
    ) {
      const concluido =
        await this.pedidoRepository.atualizarStatusCozinha(
          companyId,
          pedidoId,
          "PREPARING",
          "READY"
        );

      if (!concluido) {
        throw this.criarErro(
          "Produtos atualizados, mas houve conflito ao finalizar o pedido.",
          409
        );
      }

      return concluido;
    }

    return atualizado;
  }

  /**
   * Finaliza a preparação somente quando todos
   * os produtos estiverem prontos.
   */
  async finalizarPreparacao(companyId, pedidoId) {
    const pedido = await this.buscarPedido(companyId, pedidoId);

    if (pedido.status !== "PREPARING") {
      throw this.criarErro(
        "O pedido não está em preparação."
      );
    }

    if (!pedido.itens || pedido.itens.length === 0) {
      throw this.criarErro(
        "Não é possível finalizar um pedido sem produtos."
      );
    }

    const todosProntos = pedido.itens.every(
      (item) => item.kitchenStatus === "READY"
    );

    if (!todosProntos) {
      throw this.criarErro(
        "Existem produtos que ainda não foram preparados."
      );
    }

    const atualizado =
      await this.pedidoRepository.atualizarStatusCozinha(
        companyId,
        pedidoId,
        "PREPARING",
        "READY"
      );

    if (!atualizado) {
      throw this.criarErro(
        "Conflito ao finalizar o pedido. Atualize a tela.",
        409
      );
    }

    return atualizado;
  }
}

module.exports = KitchenService;
