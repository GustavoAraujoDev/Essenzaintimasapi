
/**
 * @file KitchenValidator.js
 * @description Centraliza as regras de validação das operações
 * realizadas no módulo de cozinha (KDS).
 *
 * @module KitchenValidator
 * @author PraFood
 */

class KitchenValidator {
  static ITEM_STATUS = Object.freeze([
    "PENDING",
    "PREPARING",
    "READY"
  ]);

  static ORDER_STATUS = Object.freeze([
    "CREATED",
    "CONFIRMED",
    "PREPARING",
    "READY"
  ]);

  static validateItemStatus(status) {
    return this.ITEM_STATUS.includes(status);
  }

  static validateOrderStatus(status) {
    return this.ORDER_STATUS.includes(status);
  }

  static validateTransition(currentStatus, newStatus) {
    const transitions = {
      CREATED: ["CONFIRMED"],
      CONFIRMED: ["PREPARING"],
      PREPARING: ["READY"],
      READY: []
    };

    return transitions[currentStatus]?.includes(newStatus) ?? false;
  }

  static validateItemTransition(currentStatus, newStatus) {
    const transitions = {
      PENDING: ["PREPARING"],
      PREPARING: ["READY"],
      READY: []
    };

    return transitions[currentStatus]?.includes(newStatus) ?? false;
  }
}

module.exports = KitchenValidator;
