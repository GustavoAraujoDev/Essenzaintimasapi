
/**
 * @file KitchenRepository.js
 * @description Responsável pelas operações de persistência
 * dos pedidos destinados à tela de cozinha (KDS).
 *
 * Reutiliza a coleção Pedido, garantindo isolamento
 * dos dados por estabelecimento (companyId).
 *
 * @module KitchenRepository
 */

const mongoose = require("mongoose");
const { PedidoModel } = require("./PedidoRepositoryMongo");

class KitchenRepository {

  /**
   * Lista pedidos que estão dentro do fluxo operacional da cozinha.
   *
   * @param {string} companyId - Identificador do estabelecimento.
   * @returns {Promise<Array>}
   */
  async listarPedidosAtivos(companyId) {
    return await PedidoModel.find({
      companyId,
      status: {
        $in: ["CREATED", "CONFIRMED", "PREPARING", "READY"]
      }
    })
      .sort({ createdAt: 1 })
      .lean();
  }

  /**
   * Busca um pedido pertencente ao estabelecimento.
   *
   * @param {string} companyId
   * @param {string} pedidoId
   * @returns {Promise<Object|null>}
   */
  async buscarPorId(companyId, pedidoId) {
    if (!companyId || !pedidoId) {
      throw new Error("Identificadores obrigatórios.");
    }

    const conditions = [{ id: pedidoId }];

    if (mongoose.Types.ObjectId.isValid(pedidoId)) {
      conditions.push({
        _id: new mongoose.Types.ObjectId(pedidoId)
      });
    }

    return await PedidoModel.findOne({
      companyId,
      $or: conditions
    }).lean();
  }

  /**
   * Atualiza o status de um pedido.
   *
   * @param {string} companyId
   * @param {string} pedidoId
   * @param {string} status
   * @returns {Promise<Object|null>}
   */
  async atualizarStatus(companyId, pedidoId, status) {
    const conditions = [{ id: pedidoId }];

    if (mongoose.Types.ObjectId.isValid(pedidoId)) {
      conditions.push({
        _id: new mongoose.Types.ObjectId(pedidoId)
      });
    }

    return await PedidoModel.findOneAndUpdate(
      {
        companyId,
        $or: conditions
      },
      {
        $set: { status },
        $push: {
          rastreamento: {
            status,
            data: new Date()
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).lean();
  }

  /**
   * Atualiza o status individual de um produto.
   *
   * @param {string} companyId
   * @param {string} pedidoId
   * @param {string} itemId
   * @param {string} kitchenStatus
   * @returns {Promise<Object|null>}
   */
  async atualizarStatusItem(
    companyId,
    pedidoId,
    itemId,
    kitchenStatus
  ) {
    const conditions = [{ id: pedidoId }];

    if (mongoose.Types.ObjectId.isValid(pedidoId)) {
      conditions.push({
        _id: new mongoose.Types.ObjectId(pedidoId)
      });
    }

    return await PedidoModel.findOneAndUpdate(
      {
        companyId,
        $or: conditions,
        "itens._id": itemId
      },
      {
        $set: {
          "itens.$.kitchenStatus": kitchenStatus
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).lean();
  }

  /**
   * Lista pedidos finalizados dentro de um período.
   *
   * @param {string} companyId
   * @param {Date} inicio
   * @param {Date} fim
   */
  async listarHistorico(companyId, inicio, fim) {
    return await PedidoModel.find({
      companyId,
      status: {
        $in: ["READY", "ON_THE_WAY", "DELIVERED", "CONCLUDED"]
      },
      createdAt: {
        $gte: inicio,
        $lte: fim
      }
    })
      .sort({ createdAt: -1 })
      .lean();
  }
}

module.exports = KitchenRepository;
