const express = require('express');
const router = express.Router();
const {
  sincronizarAniversarios,
  sincronizarLembretes,
  sincronizarAtrasos,
  sincronizarSuspensos,
  sincronizarTodos,
} = require('../services/sincronizacaoService');

const syncHandlers = {
  ani: sincronizarAniversarios,
  cdb: sincronizarLembretes,
  atrcdb: sincronizarAtrasos,
  atr: sincronizarAtrasos,
  sus: sincronizarSuspensos,
};

function normalizeResult(result) {
  const total = result?.total || 0;
  return {
    ...result,
    total,
    novos: result?.importados || 0,
    atualizados: result?.atualizados || 0,
    ignorados: result?.ignorados || 0,
  };
}

async function runSync(handler, res) {
  const result = await handler();

  if (result?.erro) {
    return res.status(500).json({
      status: 'erro',
      mensagem: result.erro,
      ...normalizeResult(result),
    });
  }

  return res.status(200).json(normalizeResult(result));
}

async function runSyncAll(req, res) {
  const result = await sincronizarTodos();

  if (result?.erro) {
    return res.status(500).json({
      status: 'erro',
      mensagem: result.erro,
      resultados: result,
    });
  }

  return res.status(200).json({ resultados: result });
}

async function runSyncByType(req, res) {
  const handler = syncHandlers[req.params.tipo];

  if (!handler) {
    return res.status(400).json({
      status: 'erro',
      mensagem: 'Tipo de sincronização inválido',
    });
  }

  return runSync(handler, res);
}

router.post('/sincronizar-todos', runSyncAll);
router.post('/sincronizar/:tipo', runSyncByType);

// Compatibilidade temporária com clientes antigos.
router.get('/sincronizar-todos', runSyncAll);
router.get('/sincronizar/:tipo', runSyncByType);

// Rotas legadas mantidas para compatibilidade.
router.get('/sync/ani', (req, res) => runSync(sincronizarAniversarios, res));
router.get('/sync/cdb', (req, res) => runSync(sincronizarLembretes, res));
router.get('/sync/atr', (req, res) => runSync(sincronizarAtrasos, res));
router.get('/sync/sus', (req, res) => runSync(sincronizarSuspensos, res));

module.exports = router;
