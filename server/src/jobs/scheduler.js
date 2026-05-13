require('dotenv').config();

const cron = require('node-cron');
const logger = require('../config/logger');
const sincronizacaoService = require('../services/sincronizacaoService');
const envioService = require('../services/envioService');
const dispatchQueueService = require('../services/dispatchQueueService');
const { gerarRelatorio } = require('../services/gerarRelatorio');
const { enviarComAnexo } = require('../services/enviarEmail');

const MODO_TESTE = process.env.MODO_TESTE === 'true';
const NUMERO_TESTE = process.env.NUMERO_TESTE || null;
const LIMITE_ENVIO = parseInt(process.env.LIMITE_ENVIO, 10) || 999999;

// === DEFINA SEUS HORÁRIOS AQUI ===
const CRON_SINCRONIZAR = '30 10 * * *'; // 10:30 da manhã
const CRON_DISPARO_1 = '0 11 * * *'; // 11:00 da manhã
const CRON_DISPARO_2 = '0 17 * * *'; // 17:00 (5pm)
const CRON_PROCESSAR_FILA = '* * * * *';
const REPORT_RECIPIENTS = process.env.REPORT_RECIPIENTS || '';

// Estado para saber se sincronizou no dia:
let sincronizouHoje = false;
let dataUltimaSincronizacao = null;

// Função para SINCRONIZAR
async function rodarSincronizacao() {
  try {
    await sincronizacaoService.sincronizarTodos();
    sincronizouHoje = true;
    dataUltimaSincronizacao = new Date().toISOString().slice(0, 10);
    logger.info('[CRON] ✅ Sincronização concluída com sucesso!');
  } catch (error) {
    logger.error('[CRON] ❌ Erro na sincronização:');
    logger.error(error && error.stack ? error.stack : error); // Mostra stack completa se existir
    logger.error('Detalhe do erro:', JSON.stringify(error, null, 2));
  }
}

// Função para DISPARAR CAMPANHAS
async function rodarDisparo({ enviarRelatorioAoFinal = false } = {}) {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    if (dataUltimaSincronizacao !== hoje) {
      sincronizouHoje = false;
    }

    // Garante que sincronizou hoje antes de disparar (ou dispara mesmo assim)
    if (!sincronizouHoje) {
      logger.warn(
        '[CRON] ⚠️ Tentando disparar sem sincronização prévia do dia!'
      );
      await rodarSincronizacao();
    }
    logger.info('[CRON] 🚀 Iniciando disparo das campanhas...');
    const job = await dispatchQueueService.enqueueDispatch({
      numeroTeste: MODO_TESTE ? NUMERO_TESTE : null,
      limitePorCampanha: LIMITE_ENVIO,
      enviarRelatorioAoFinal,
    });
    logger.info(`[CRON] ✅ Disparo enfileirado. Job: ${job.id}`);
  } catch (err) {
    logger.error('[CRON] ❌ Erro no disparo das campanhas:');
    logger.error(err);
  }
}

// Função para gerar e enviar o relatório por e-mail
async function relatorioPosEnvio() {
  try {
    // Gerar relatório em memória (sem salvar em disco)
    const relatorio = await gerarRelatorio('logs_envios', {}, { salvarArquivo: false });

    if (relatorio) {
      if (!REPORT_RECIPIENTS) {
        logger.warn('[CRON] ⚠️ REPORT_RECIPIENTS não configurado; relatório não enviado.');
        return;
      }

      await enviarComAnexo({
        para: REPORT_RECIPIENTS,
        assunto: 'Relatório de envios do dia',
        texto: 'Segue em anexo o relatório das campanhas disparadas às 11:00.',
        bufferAnexo: relatorio.buffer,
        nomeArquivo: relatorio.nomeArquivo,
      });
      logger.info('[CRON] 📧 Relatório enviado por e-mail com sucesso!');
    } else {
      logger.warn(
        '[CRON] ⚠️ Não foi possível gerar relatório para envio por e-mail.'
      );
    }
  } catch (err) {
    logger.error('[CRON] ❌ Erro ao gerar/enviar relatório por e-mail:', err);
  }
}

// === AGENDAMENTOS ===
cron.schedule(CRON_SINCRONIZAR, () => {
  logger.info('[CRON] ⏰ Executando sincronização agendada (10:30)...');
  rodarSincronizacao();
});

cron.schedule(CRON_PROCESSAR_FILA, async () => {
  const processamento = await dispatchQueueService.processNextDispatchJob();
  if (processamento?.result && processamento.job?.payload?.enviarRelatorioAoFinal) {
    await relatorioPosEnvio();
  }
});

cron.schedule(CRON_DISPARO_1, async () => {
  logger.info('[CRON] ⏰ Executando disparo agendado (11:00)...');
  await rodarDisparo({ enviarRelatorioAoFinal: true });
});

cron.schedule(CRON_DISPARO_2, async () => {
  logger.info('[CRON] ⏰ Executando disparo agendado (17:00)...');
  const temPendentesOuErro = await envioService.temPendentesOuErro();
  if (temPendentesOuErro) {
    logger.info(
      '[CRON] Encontrados registros pendentes ou erro. Disparando campanhas...'
    );
    await rodarDisparo();
  } else {
    logger.info(
      '[CRON] 🚫 Nenhum registro pendente ou erro. Disparo das 17h cancelado.'
    );
  }
});

// Rodar manualmente se desejar, para debug:
if (require.main === module && process.env.FORCAR_EXEC === 'true') {
  (async () => {
    await rodarSincronizacao();
    await rodarDisparo();
    process.exit(0);
  })();
} else {
  logger.info('[CRON] ⏳ Scheduler iniciado. Aguardando horários agendados...');
}
