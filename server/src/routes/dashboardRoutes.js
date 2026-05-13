const express = require('express');
const router = express.Router();
const { query, validationResult } = require('express-validator');
const dashboardController = require('../controller/dashboardController');

// Middleware para validar os resultados
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Rotas principais do dashboard
router.get('/', dashboardController.getDashboard);
router.get('/summary', dashboardController.getDashboard); // Agora é um alias para getDashboard

// Envios por período - validar possíveis parâmetros de data
router.get(
  '/envios',
  [
    query('dataInicio')
      .optional()
      .isISO8601()
      .withMessage('Data inicial deve estar no formato ISO8601'),
    query('dataFim')
      .optional()
      .isISO8601()
      .withMessage('Data final deve estar no formato ISO8601'),
    query('dias')
      .optional()
      .isInt({ min: 1, max: 365 })
      .withMessage('Dias deve ser um número entre 1 e 365'),
    validate,
  ],
  dashboardController.getEnviosPorPeriodo
);

// Rota alternativa para envios por período (compatibilidade)
router.get('/envios-por-periodo', [
  query('dataInicio').optional().isISO8601().withMessage('Data inicial deve estar no formato ISO8601'),
  query('dataFim').optional().isISO8601().withMessage('Data final deve estar no formato ISO8601'),
  query('dias').optional().isInt({ min: 1, max: 365 }).withMessage('Dias deve ser um número entre 1 e 365'),
  validate
], dashboardController.getEnviosPorPeriodo);


// Rota para campanhas
router.get('/campanhas', dashboardController.getCampanhas);

// Logs de envio - validar limite
router.get('/logs-envio', [
  query('limit').optional().isInt({ min: 1, max: 9999 }).withMessage('Limite deve ser um número entre 1 e 9999'),
  validate
], dashboardController.getLogsEnvio);

// Rotas para mensagens (ambas apontam para a mesma função)
router.get(
  '/messages',
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 500 })
      .withMessage('Limite deve ser um número entre 1 e 500'),
    query('skip')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Skip deve ser um número não negativo'),
    query('contrato').optional().isString().trim(),
    query('celular').optional().isString().trim(),
    query('dataInicio')
      .optional()
      .isISO8601()
      .withMessage('Data inicial deve estar no formato ISO8601'),
    query('dataFim')
      .optional()
      .isISO8601()
      .withMessage('Data final deve estar no formato ISO8601'),
    validate,
  ],
  dashboardController.getMessages
);

// Alias para /messages (compatibilidade)
router.get(
  '/mensagens',
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 500 })
      .withMessage('Limite deve ser um número entre 1 e 500'),
    query('skip')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Skip deve ser um número não negativo'),
    query('dataInicio')
      .optional()
      .isISO8601()
      .withMessage('Data inicial deve estar no formato ISO8601'),
    query('dataFim')
      .optional()
      .isISO8601()
      .withMessage('Data final deve estar no formato ISO8601'),
    validate,
  ],
  dashboardController.getMessages
);

// Status do sistema
router.get('/status', dashboardController.getSystemStatus);

// Compatibilidade com rota antiga
router.get('/system-status', dashboardController.getSystemStatus);

module.exports = router;