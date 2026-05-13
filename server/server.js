require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const logger = require('./src/config/logger');
const scheduler = require('./src/jobs/scheduler');

// Rotas
const robotRoutes = require('./src/routes/robotRoutes');
const syncRoutes = require('./src/routes/syncRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const campaignRoutes = require('./src/routes/campaignRoutes');
const webhookRoutes = require('./src/routes/webhookRoutes');
const dispatchJobRoutes = require('./src/routes/dispatchJobRoutes');
const authRoutes = require('./src/routes/authRoutes');
const { requireAdmin, requireAuth } = require('./src/middleware/authMiddleware');

const app = express();

// Middleware de segurança
app.use(helmet());

// Configuração do CORS
function parseAllowedOrigins() {
  const configuredOrigins = String(process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const localOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
  ];

  return new Set(
    process.env.NODE_ENV === 'production'
      ? configuredOrigins
      : [...configuredOrigins, ...localOrigins]
  );
}

const allowedOrigins = parseAllowedOrigins();
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origem não permitida pelo CORS: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// Parsing de JSON e limite de tamanho
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Logging das requisições
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`);
  next();
});

// Rota de saúde
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
});

// Rotas da API
app.use('/api/auth', authRoutes);
app.use('/api/robot', requireAuth, requireAdmin, robotRoutes);
app.use('/api/sync', requireAuth, requireAdmin, syncRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/campaigns', requireAuth, campaignRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/dispatch-jobs', requireAuth, requireAdmin, dispatchJobRoutes);

// Tratamento para rotas não encontradas
app.use((req, res) => {
  res.status(404).json({
    status: 'erro',
    mensagem: 'Rota não encontrada',
  });
});

// Tratamento global de erros
app.use((err, req, res, next) => {
  logger.error(`Erro não tratado: ${err.message}`);
  res.status(500).json({
    status: 'erro',
    mensagem: 'Erro interno no servidor',
  });
});

// Porta
const PORT = process.env.PORT || 5050;
const server = app.listen(PORT, () => {
  logger.info(`🚀 Servidor rodando na porta ${PORT}`);
  logger.info(`📄 API disponível na porta ${PORT}`);
  logger.info('⏰ Scheduler inicializado e agendamentos configurados');
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.warn('🛑 Encerrando o servidor...');
  server.close(() => {
    logger.info('Servidor encerrado com sucesso.');
    process.exit(0);
  });
});
