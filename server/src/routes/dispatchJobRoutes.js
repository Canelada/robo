const express = require('express');
const dispatchQueueService = require('../services/dispatchQueueService');

const router = express.Router();

const VALID_STATUSES = new Set(['queued', 'running', 'retry', 'failed', 'done']);

router.get('/', async (req, res) => {
  try {
    const status = req.query.status ? String(req.query.status) : null;
    if (status && !VALID_STATUSES.has(status)) {
      return res.status(400).json({ erro: 'Status de job inválido' });
    }

    const limit = Math.min(parseInt(req.query.limit || '50', 10) || 50, 100);
    const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);

    const [jobs, resumo] = await Promise.all([
      dispatchQueueService.listarJobs({ status, limit, offset }),
      dispatchQueueService.obterResumoJobs(),
    ]);

    return res.json({
      resumo,
      jobs,
      pagination: {
        limit,
        offset,
        returned: jobs.length,
      },
    });
  } catch (error) {
    return res.status(500).json({ erro: error.message });
  }
});

module.exports = router;
