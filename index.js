/**
 * @file Server bootstrap
 * @description Arquivo principal responsável por inicializar a aplicação,
 * configurar middlewares, registrar rotas e iniciar o servidor HTTP.
 *
 * @requires dotenv
 * @requires express
 * @requires body-parser
 * @requires cors
 * @requires ./interfaces/http/routes/product-routes
 * @requires ./interfaces/http/routes/pedido-routes
 * @requires ./infra/database/mongodb/mongodb-connection
 */

require("dotenv").config();

const { swaggerUi, swaggerSpec } = require("./swagger");
const express = require("express");
const bodyParser = require("body-parser");
const pinoHttp = require("pino-http");
const client = require("prom-client");
const corsMiddleware = require("./interfaces/http/middlewares/cors.middleware");
const cookie = require("cookie-parser");

const productRoutes = require("./interfaces/http/routes/product-routes");
const pedidoRoutes = require("./interfaces/http/routes/pedido-routes");
const CupomRoutes = require("./interfaces/http/routes/CupomRoutes");
const TaxaRoutes = require("./interfaces/http/routes/taxaRoutes");
const VeiculoRoutes = require("./interfaces/http/routes/motoboy-routes");
const criarVendaPDVRoutes = require("./interfaces/http/routes/vendaPDVRoutes");
const connectToDatabase = require("./infra/database/mongodb/mongodb-connection");
const AuthMiddleware = require("./interfaces/http/auth/AuthMiddleware");
const JwtService = require("./interfaces/http/auth/JwtService");
const jwtService = new JwtService();
const {ProductRepositoryMongo, ProductModel} = require("./infra/repositories/productRepositoryMongo");
const { PedidoRepositoryMongo } = require("./infra/repositories/pedidoRepositoryMongo");
const pedidoRepository = new PedidoRepositoryMongo();
const CriarVendaPDVUseCase = require("./application/use-cases/CriarVendaPDVUseCase");
const CancelarVendaPDVUseCase = require("./application/use-cases/CancelarVendaPDVUseCase");
const VendaRepositoryMongo = require(
  "./infra/repositories/VendaRepositoryMongo"
);
const { globalRateLimit } = require("./interfaces/http/middlewares/rate-limit.middleware");
const VendaModel = VendaRepositoryMongo.VendaModel;
const { eventDispatcher } = require("./bootstrap/container");
const createKitchenSocket = require("./Sockets/KitchenSockets");
// KDS - Kitchen Display System
const createKitchenRoutes = require("./interfaces/http/routes/KitchenRoutes");
const KitchenService = require("./domain/services/KitchenService");
const KitchenController = require("./interfaces/http/controllers/KitchenController");


// Importe também o repositório e o caso de uso de cancelamento

// usando os caminhos reais do seu projeto.

// Instancie o repositório de vendas

const vendaRepository = new VendaRepositoryMongo();
const productRepository = new ProductRepositoryMongo();

// Instancie o caso de uso

const criarVendaUseCase = new CriarVendaPDVUseCase(
  vendaRepository,
  productRepository
);
 
const cancelarVendaUseCase = new CancelarVendaPDVUseCase(
  vendaRepository,
  productRepository, // <-- NOVO: Repositório de produtos para repor o estoque
  null,  // (opcional ou null)
  eventDispatcher    // (opcional ou null para auditoria)
);

const { UserRepositoryMongo } = require( "./infra/repositories/UserRepositoryMongo");
const MembershipRepositoryMongo = require("./infra/repositories/MembershipRepositoryMongo");
const userRepository = new UserRepositoryMongo();
const membershipRepository = new MembershipRepositoryMongo();

const authMiddleware = AuthMiddleware(
  jwtService,
  userRepository,
  membershipRepository
);

const GerarRelatorioVendasUseCase = require(
  "./application/GerarRelatorioVendasUseCase"
);

const criarRotasRelatorioVendas = require("./interfaces/http/routes/relatorioVendasRoutes");

// Reutilize o middleware de autenticação já configurado no seu servidor.

const gerarRelatorioVendasUseCase = new GerarRelatorioVendasUseCase(vendaRepository);



/**

 * =========================
 * METRICS (Prometheus)
 * =========================
 */

// Coleta métricas padrão (CPU, memória, etc)
client.collectDefaultMetrics();

// Histograma de tempo de resposta
const httpRequestDurationMicroseconds = new client.Histogram({
  name: "http_request_duration_ms",
  help: "Duração das requisições HTTP em ms",
  labelNames: ["method", "route", "code"],
});

/**
 * Instância principal da aplicação Express.
 * @type {import("express").Express}
 */
const app = express();

// ==============================
// CONFIGURAÇÃO DE PROXY
// ==============================

// A API está hospedada na Vercel.
// A confiança nos proxies deve corresponder
// à cadeia real de encaminhamento.
app.set("trust proxy", 1);

// Proteção geral da API
app.use(globalRateLimit);

/**
 * =========================
 * Middlewares globais
 * =========================
 */

/**
 * Middleware responsável por interpretar requisições JSON.
 */
app.use(bodyParser.json());

/**
 * Middleware responsável por permitir requisições CORS.
 */
app.use(corsMiddleware());

app.use(cookie());

// 🔥 LOGS AUTOMÁTICOS (pino)
app.use(pinoHttp());

// 🔥 MÉTRICAS DE PERFORMANCE
app.use((req, res, next) => {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;

    httpRequestDurationMicroseconds
      .labels(req.method, req.route?.path || req.url, res.statusCode)
      .observe(duration);
  });

  next();
});

/**
 * =========================
 * ROTAS ESPECIAIS (OBSERVABILIDADE)
 * =========================
 */

app.get("/debug/ip", (req, res) => {
  res.json({
    ip: req.ip,
    socketIp: req.socket.remoteAddress,
    forwardedFor: req.headers["x-forwarded-for"],
    realIp: req.headers["x-real-ip"],
    ips: req.ips
  });
});

// ✅ Healthcheck
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date(),
  });
});

// ✅ Métricas Prometheus
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

/**
 * =========================
 * Registro de rotas
 * =========================
 */

/**
 * Rotas relacionadas a produtos.
 * @route /products
 */
app.use("/products", productRoutes);

/**
 * Rotas relacionadas a pedidos.
 * @route /pedidos
 */
app.use("/pedidos", pedidoRoutes);

/**
 * Rotas relacionadas a pedidos.
 * @route /Cupom
 */
app.use("/cupom", CupomRoutes);

/**
 * Rotas relacionadas a pedidos.
 * @route /taxa
 */
app.use("/taxas", TaxaRoutes);

/**
 * Rotas relacionadas a pedidos.
 * @route /veiculos
 */
app.use("/veiculos", VeiculoRoutes);

app.use(
  "/vendas",
  criarRotasRelatorioVendas({
    authMiddleware,
    gerarRelatorioVendasUseCase,
  })
);


app.use(
  "/vendas",
  criarVendaPDVRoutes({
    criarVendaUseCase,
    cancelarVendaUseCase,
    vendaRepository,
    authMiddleware: authMiddleware,
  })
);

/**
 * =========================
 * Inicialização do servidor
 * =========================
 */

/**
 * Porta em que o servidor será executado.
 * @type {number}
 */
const PORT = Number(process.env.PORT) || 5001;

/**
 * Inicializa a conexão com o banco de dados.
 */
connectToDatabase();

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * Inicia o servidor HTTP.
 */

// 🔌 1. Criar o servidor HTTP acoplado ao Express (Necessário para o Socket.io)
const http = require("http");
const { Server } = require("socket.io");
const server = http.createServer(app);

// 🔌 2. Inicializar o Socket.io permitindo conexões externas do Agente Local
// 🔌 2. Inicializar o Socket.io permitindo conexões externas do Agente Local
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Referência global do socket conectado
let socketLojaAtivo = null;

io.on("connection", (socket) => {
  // 🔥 CORREÇÃO: Vincula a impressora IMEDIATAMENTE na conexão, sem precisar do "registrar-loja"
  socketLojaAtivo = socket;
  console.log(
    `🏪 [SOCKET] Impressora local conectada e PRONTA! ID: ${socket.id}`,
  );

  socket.on("disconnect", () => {
    if (socketLojaAtivo && socketLojaAtivo.id === socket.id) {
      socketLojaAtivo = null;
      console.log(
        `🛑 [SOCKET] Agente de impressão local desconectou. ID: ${socket.id}`,
      );
    }
  });
});

// 🔌 3. Disponibilizar o socketLojaAtivo globalmente no Express
app.set("io", io);
app.set("getSocketLoja", () => socketLojaAtivo);

// ========================================
// KDS - AUTENTICAÇÃO DO SOCKET
// ========================================

function extractAccessTokenFromSocket(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === "string" && authToken.trim()) {
    return authToken.trim();
  }

  const cookieHeader = socket.handshake?.headers?.cookie;
  if (typeof cookieHeader !== "string" || !cookieHeader) {
    return null;
  }

  const match = cookieHeader.match(/(?:^|;\s*)accessToken=([^;]+)/);
  if (!match) {
    return null;
  }

  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}

async function resolveKitchenIdentity(socket) {
  const token = extractAccessTokenFromSocket(socket);

  if (!token) {
    throw new Error("TOKEN_MISSING");
  }

  let payload;

  try {
    payload = jwtService.verifyAccessToken(token);
  } catch (error) {
    throw new Error("TOKEN_INVALID");
  }

  if (
    payload?.type !== "USER" ||
    typeof payload.sub !== "string" ||
    !payload.sub.trim() ||
    typeof payload.companyId !== "string" ||
    !payload.companyId.trim()
  ) {
    throw new Error("TOKEN_PAYLOAD_INVALID");
  }

  const userId = payload.sub;
  const companyId = payload.companyId;

  const user = await userRepository.findById(userId);

  if (!user || user.status !== "ACTIVE") {
    throw new Error("USER_INACTIVE");
  }

  const membership =
    await membershipRepository.buscarPorUserECompany(
      String(user.id),
      companyId
    );

  if (!membership || membership.status !== "ACTIVE") {
    throw new Error("MEMBERSHIP_INVALID");
  }

  const membershipRole = String(membership.role || "")
    .trim()
    .toUpperCase();

  const roleMap = {
    OWNER: "ADMIN",
    ADMIN: "ADMIN",
    STAFF: "EMPLOYEE"
  };

  const effectiveRole = roleMap[membershipRole];

  if (!effectiveRole) {
    throw new Error("INVALID_MEMBERSHIP_ROLE");
  }

  const globalRole = String(user.role || "")
    .trim()
    .toUpperCase();

  const compatibleRoles = {
    ADMIN: ["OWNER", "ADMIN"],
    EMPLOYEE: ["STAFF"]
  };

  if (
    !compatibleRoles[globalRole] ||
    !compatibleRoles[globalRole].includes(membershipRole)
  ) {
    throw new Error("MEMBERSHIP_ROLE_MISMATCH");
  }

  return {
    userId: String(user.id),
    companyId: String(membership.companyId),
    role: effectiveRole
  };
}

// ========================================
// KDS - SOCKET DA COZINHA
// ========================================

const kitchenSocket = createKitchenSocket({
  io,
  resolveKitchenIdentity
});

// 2. Agora sim passe para o service
const kitchenService = new KitchenService(
    pedidoRepository,
    kitchenSocket
);

const kitchenController = new KitchenController(
    kitchenService
);

const kitchenRoutes = createKitchenRoutes({
    kitchenController,
    authMiddleware
});

app.set("kitchenSocket", kitchenSocket);

app.use("/kitchen", kitchenRoutes);

/**
 * Inicia o servidor HTTP (Alterado de app.listen para server.listen)
 */
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
