const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Criar diretório de logs se não existir
const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}

// Determinar ambiente
const isProd = process.env.NODE_ENV === 'production';

// Formato de data para o console e arquivos
const timeFormat = winston.format.timestamp({
  format: 'YYYY-MM-DD HH:mm:ss',
});

// Formato para logs no console
const consoleFormat = winston.format.combine(
  timeFormat,
  winston.format.printf(({ timestamp, level, message }) => {
    return `${timestamp} [${level.toUpperCase()}]: ${message}`;
  })
);

// Formato para logs em arquivo (mais detalhado)
const fileFormat = winston.format.combine(timeFormat, winston.format.json());

const configuredLevel = process.env.LOG_LEVEL || (isProd ? 'info' : 'debug');

// Configuração do logger
const logger = winston.createLogger({
  level: configuredLevel,
  format: isProd ? fileFormat : consoleFormat,
  transports: [
    // Console sempre ativo
    new winston.transports.Console({
      format: consoleFormat,
    }),

    // Arquivo para erros (sempre salvar)
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 10,
    }),

    // Arquivo para todos os logs
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 10485760, // 10MB
      maxFiles: 5,
    }),
  ],
});

// Em produção, reduz verbosidade
if (isProd) {
  // Sobrescrever método debug para não fazer nada em produção
  logger.debug = () => {};
}

module.exports = logger;
