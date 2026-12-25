
const rateLimit = require("express-rate-limit");

// Limitação geral da API
const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Muitas requisições. Tente novamente mais tarde."
  }
});

// Proteção específica para login
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Muitas tentativas de login. Aguarde antes de tentar novamente."
  }
});

module.exports = {
  globalRateLimit,
  loginRateLimit
};
