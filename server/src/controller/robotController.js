// src/controllers/robotController.js

const logger = require('../config/logger');
const { sincronizarCampanha } = require('../services/sincronizacaoService');
const dispatchQueueService = require('../services/dispatchQueueService');
const db = require('../database/database');

function verificarAutenticacao(token) {
  if (!token) return false;
  if (token === process.env.ROBOT_AUTH_KEY) return true;
  if (
    token.startsWith('Bearer ') &&
    token.substring(7) === process.env.ROBOT_AUTH_KEY
  )
    return true;
  return false;
}

function verificarReqAutenticada(req) {
  if (req.user) return true;
  const token =
    req.headers && req.headers['authorization']
      ? req.headers['authorization']
      : null;
  return verificarAutenticacao(token);
}

// --- Sincronizar campanhas ---
async function sincronizar(req, res) {
  try {
    if (!verificarReqAutenticada(req)) {
      logger.warn(
        `🔒 Tentativa de acesso não autorizado ao endpoint de sincronização`
      );
      return res.status(401).json({ erro: 'Não autorizado' });
    }
    const { tipo } = req.params;
    const tipoUpper = tipo.toUpperCase();
    logger.info(`🔄 Iniciando sincronização do tipo: ${tipoUpper}`);
    const resultados = await sincronizarCampanha(tipoUpper);
    const total = resultados.total || resultados.totais?.total || 0;
    logger.info(
      `✅ Sincronização concluída. Total de registros: ${total}`
    );
    res.status(200).json({ total, resultados });
  } catch (error) {
    logger.error(
      `❌ Erro ao sincronizar campanha ${req.params.tipo}: ${error.message}`
    );
    res.status(500).json({ erro: error.message });
  }
}

// --- Disparar todas as campanhas ativas para teste ---
async function dispararTodasCampanhas(req, res) {
  try {
    if (!verificarReqAutenticada(req)) {
      logger.warn(
        `🔒 Tentativa de acesso não autorizado ao endpoint de disparo de teste`
      );
      return res.status(401).json({ erro: 'Não autorizado' });
    }

    const {
      numeroTeste,
      limitePorCampanha = 10,
      campanhaId,
      confirmarEnvioReal = false,
    } = req.body;
    if (!numeroTeste && !confirmarEnvioReal) {
      return res.status(400).json({
        erro: 'Informe numeroTeste ou confirmarEnvioReal=true',
      });
    }

    logger.info(
      `🧪 Enfileirando disparo${numeroTeste ? ` de teste para ${numeroTeste}` : ' real'} (limite: ${limitePorCampanha})`
    );
    const job = await dispatchQueueService.enqueueDispatch({
      numeroTeste,
      limitePorCampanha,
      campanhaId,
    });
    res.status(202).json({
      sucesso: true,
      status: 'queued',
      jobId: job.id,
      modo: numeroTeste ? 'teste' : 'producao',
      numeroTeste,
    });
  } catch (error) {
    logger.error(`❌ Erro ao disparar campanhas: ${error.message}`);
    res.status(500).json({ erro: error.message });
  }
}

// --- Contar mensagens pendentes (todas as tabelas) ---
async function contarMensagensPendentes() {
  try {
    const tabelas = ['aniversarios', 'lembretes', 'atrasos', 'suspensos'];
    let total = 0;
    for (const tabela of tabelas) {
      const { rows } = await db.query(
        `SELECT COUNT(*) FROM ${tabela} WHERE status = 'pendente'`
      );
      total += parseInt(rows[0].count) || 0;
    }
    return total;
  } catch (error) {
    logger.error(`❌ Erro ao contar mensagens pendentes: ${error.message}`);
    return 0;
  }
}

module.exports = {
  sincronizar,
  dispararTodasCampanhas,
  contarMensagensPendentes,
};
