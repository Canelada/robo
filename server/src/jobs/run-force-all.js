require('dotenv').config();

const logger = require('../config/logger');
const { sincronizarTodos } = require('../services/sincronizacaoService');
const { dispararTodas } = require('../services/envioService');
const db = require('../database/database');

async function runForceAll() {
  logger.info('🚀 Iniciando rotina completa PostgreSQL: sincronizar + disparar');

  const sincronizacao = await sincronizarTodos();
  if (sincronizacao?.erro) {
    throw new Error(sincronizacao.erro);
  }

  const envio = await dispararTodas();

  logger.info('✅ Rotina completa finalizada', {
    sincronizacao,
    envio,
  });

  return { sincronizacao, envio };
}

if (require.main === module) {
  runForceAll()
    .then(() => process.exit(0))
    .catch((error) => {
      logger.error(`❌ Erro na rotina completa PostgreSQL: ${error.message}`);
      process.exit(1);
    })
    .finally(async () => {
      await db.end();
    });
}

module.exports = runForceAll;
