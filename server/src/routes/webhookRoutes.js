const express = require('express');
const webhookService = require('../services/webhookService');

const router = express.Router();

function validarWebhookSecret(req, res, next) {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return next();

  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ')
    ? authorization.substring(7)
    : authorization;

  if (req.headers['x-webhook-secret'] === secret || token === secret) {
    return next();
  }

  return res.status(401).json({ erro: 'Webhook não autorizado' });
}

router.post('/:provider', validarWebhookSecret, async (req, res) => {
  try {
    const resultado = await webhookService.registrarWebhook(
      req.params.provider,
      req.body
    );

    return res.status(202).json({
      sucesso: true,
      eventoId: resultado.event.id,
      logsAtualizados: resultado.logsAtualizados,
    });
  } catch (error) {
    return res.status(500).json({
      sucesso: false,
      erro: error.message,
    });
  }
});

module.exports = router;
