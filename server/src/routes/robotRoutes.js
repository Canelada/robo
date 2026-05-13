// src/routes/robotRoutes.js
const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const { dispararTodasCampanhas } = require('../controller/robotController');
const {
  enviarMensagensReaisRedirecionadas,
} = require('../services/envioService');
const db = require('../database/database');
const logger = require('../config/logger');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

router.post('/disparar-todos', dispararTodasCampanhas);

// Nova rota - Testar com dados reais redirecionando para um número específico
router.post(
  '/testar-dados-reais/:id?',
  [
    param('id').optional().isString().trim(),
    body('numero')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Número de redirecionamento é obrigatório'),
    body('nome').optional().isString().trim(),
    body('limite')
      .optional()
      .isInt({ min: 1, max: 10 })
      .withMessage('Limite deve ser um número entre 1 e 10'),
    body('marcarComoEnviado')
      .optional()
      .isBoolean()
      .withMessage('O campo marcarComoEnviado deve ser um booleano'),
    validate,
  ],
  async (req, res) => {
    try {
      const { id } = req.params;
      const { numero, nome, limite = 1, marcarComoEnviado = false } = req.body;

      let campanha;

      // Buscar campanha por ID ou Nome no Postgres
      if (id) {
        const { rows } = await db.query(
          'SELECT * FROM campanhas WHERE id::text = $1 OR codigo = $1 LIMIT 1',
          [id]
        );
        campanha = rows[0];
      } else if (nome) {
        const { rows } = await db.query(
          "SELECT * FROM campanhas WHERE LOWER(nome) LIKE '%' || $1 || '%' LIMIT 1",
          [nome.toLowerCase()]
        );
        campanha = rows[0];
      } else {
        return res.status(400).json({
          status: 'erro',
          mensagem: 'ID ou nome da campanha não fornecido',
        });
      }

      if (!campanha) {
        return res.status(404).json({
          status: 'erro',
          mensagem: 'Campanha não encontrada',
        });
      }

      if (marcarComoEnviado === true) {
        logger.warn(
          `⚠️ ATENÇÃO: Os registros reais serão marcados como ENVIADOS após o teste!`
        );
      } else {
        logger.info(`ℹ️ Os registros permanecerão como PENDENTES após o teste`);
      }

      const limiteMaximo = Math.min(parseInt(limite), 10);

      const resultado = await enviarMensagensReaisRedirecionadas(
        campanha,
        numero,
        limiteMaximo,
        marcarComoEnviado === true
      );

      return res.json({
        ...resultado,
        campanhaId: campanha.codigo || String(campanha.id),
        campanhaNome: campanha.nome,
        numeroRedirecionamento: numero,
        registrosProcessados: limiteMaximo,
        dataRealMantida: true,
      });
    } catch (error) {
      logger.error(
        `❌ Erro ao processar teste com dados reais: ${error.message}`
      );
      return res.status(500).json({
        status: 'erro',
        mensagem: error.message,
      });
    }
  }
);

module.exports = router;
