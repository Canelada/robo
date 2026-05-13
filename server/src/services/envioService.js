const db = require('../database/database');
const logger = require('../config/logger');
const { montarTokensCampanha } = require('./campanhaMensagemService');
const { enviarMensagem } = require('./messagingService');
const { formatarTelefone, sleep } = require('../utils/utils');
const LogService = require('./logService');

// Extrai IDs do retorno do provedor de mensageria
function extrairIds(response, traceIdHeader) {
  let dispatchid = null;
  let traceid = traceIdHeader || null;

  if (response) {
    if (response.id) {
      dispatchid = response.id;
    }
    if (response.dispatchId) {
      dispatchid = response.dispatchId;
    }
    if (Array.isArray(response.dispatches) && response.dispatches[0]) {
      dispatchid = response.dispatches[0].id;
    }
    if (response.traceId) {
      traceid = response.traceId;
    }
    if (response.tracedId) {
      traceid = response.tracedId;
    }
  }
  return { dispatchid, traceid };
}

// Função flexível para todos os tipos de campanha:
async function buscarRegistrosPorTipoCampanha(tipo, campanhaId) {
  if (tipo.startsWith('ANI')) {
    return (
      await db.query(
        `SELECT * FROM aniversarios WHERE status = 'pendente' AND campanha_id = $1`,
        [campanhaId]
      )
    ).rows;
  }
  if (tipo.startsWith('CDB')) {
    return (
      await db.query(
        `SELECT * FROM lembretes WHERE status = 'pendente' AND campanha_id = $1`,
        [campanhaId]
      )
    ).rows;
  }
  if (tipo.startsWith('SUS')) {
    return (
      await db.query(
        `SELECT * FROM suspensos WHERE status = 'pendente' AND campanha_id = $1`,
        [campanhaId]
      )
    ).rows;
  }
  if (tipo.startsWith('ATRCDB') || tipo.startsWith('CONTRATO')) {
    return (
      await db.query(
        `SELECT * FROM atrasos WHERE status = 'pendente' AND campanha_id = $1`,
        [campanhaId]
      )
    ).rows;
  }
  return [];
}

async function atualizarRegistro(tipo, id, updateFields) {
  const tabela = tipo.startsWith('ANI')
    ? 'aniversarios'
    : tipo.startsWith('CDB')
    ? 'lembretes'
    : tipo.startsWith('ATRCDB')
    ? 'atrasos'
    : tipo.startsWith('SUS')
    ? 'suspensos'
    : tipo.startsWith('CONTRATO')
    ? 'atrasos'
    : null;
  if (!tabela) return;

  // Blindagem para não vazar campos não existentes
  if (updateFields.hasOwnProperty('erro')) delete updateFields.erro;
  if (updateFields.hasOwnProperty('mensagem')) delete updateFields.mensagem;
  if (updateFields.hasOwnProperty('stack')) delete updateFields.stack;
  if (updateFields.hasOwnProperty('contexto')) delete updateFields.contexto;

  const fields = Object.keys(updateFields);
  const values = Object.values(updateFields);
  const sets = fields.map((field, i) => `${field} = $${i + 1}`).join(', ');

  const query = `
    UPDATE ${tabela}
    SET ${sets}, updated_at = NOW()
    WHERE id = $${fields.length + 1}
  `;
  await db.query(query, [...values, id]);
}

async function processarEnvioCampanha(
  registros,
  campanha,
  tipo,
  numeroTeste = null
) {
  const stats = { total: registros.length, enviados: 0, erros: 0, pulados: 0 };

  for (const registro of registros) {
    const campanhaId =
      campanha?.codigo ||
      campanha?.campanha_id ||
      registro.campanha_id ||
      registro.campanhaId;
    const campanhanome = campanha?.nome || 'Campanha desconhecida';
    const numeroSeguro = registro.numero || registro.celular || '-';
    const contratanteSeguro =
      registro.contratante || registro.nomeCliente || '-';
    const contextoObj = {
      registroId: registro.id,
      tipoCampanha: tipo,
      campanhaId,
      provider: campanha?.provider || process.env.MESSAGING_PROVIDER,
    };

    if (!campanhaId || typeof campanhaId !== 'string') {
      logger.error(
        `❌ Campanha inválida! registro.id=${registro.id} campanhaId=${campanhaId}`
      );
      await atualizarRegistro(tipo, registro.id, { status: 'erro' });
      stats.pulados++;
      continue;
    }

    try {
      if (numeroTeste) {
        registro.numero = numeroTeste;
        registro.celular = numeroTeste;
        logger.info(
          `[MODO TESTE] Número sobrescrito para ${numeroTeste} para registro ${registro.id}`
        );
      }

      const telefone = numeroTeste || formatarTelefone(registro.celular);

      // Só pula (sem log!) se telefone inválido
      if (!telefone || telefone.length < 10) {
        logger.warn(`⚠️ Telefone inválido para registro: ${registro.id}`);
        await atualizarRegistro(tipo, registro.id, { status: 'erro' });
        stats.pulados++;
        continue;
      }

      const tokens = montarTokensCampanha(registro);
      const resultado = await enviarMensagem({
        provider: campanha?.provider,
        to: telefone,
        template: campanha?.template_mensagem,
        templateId: campanha?.template_id,
        tokens,
        fallbackText:
          campanha?.template_mensagem ||
          registro.mensagem ||
          `Olá ${tokens.nomeCliente || ''}`.trim(),
      });

      let dispatchid = '-';
      let traceid = '-';
      let providerResponse = resultado && resultado.data ? resultado.data : null;

      if (resultado.success) {
        const extraidos = extrairIds(providerResponse, resultado.traceId);
        dispatchid = extraidos.dispatchid || '-';
        traceid = extraidos.traceid || '-';

        await atualizarRegistro(tipo, registro.id, {
          status: 'enviado',
          data_envio: new Date(),
          dispatchid,
          traceid,
          response: providerResponse ? JSON.stringify(providerResponse) : null,
        });

        // Só loga SUCESSO!
        await LogService.registrarEnvio({
          numero_contrato:
            registro.numero_contrato || registro.contrato || null,
          campanhaid: campanhaId,
          campanhanome,
          numero: numeroSeguro,
          contratante: contratanteSeguro,
          mensagem: 'Enviado com sucesso',
          status: 'enviado',
          dispatchid,
          traceid,
          response: providerResponse ? JSON.stringify(providerResponse) : null,
          erro_tecnico: null,
          contexto: JSON.stringify(contextoObj),
        });

        stats.enviados++;
      } else {
        const extraidos = extrairIds(providerResponse, resultado.traceId);
        dispatchid = extraidos.dispatchid || '-';
        traceid = extraidos.traceid || '-';

        await atualizarRegistro(tipo, registro.id, { status: 'erro' });

        // Só loga FALHA DE ENVIO!
        await LogService.registrarEnvio({
          numero_contrato:
            registro.numero_contrato || registro.contrato || null,
          campanhaid: campanhaId,
          campanhanome,
          numero: numeroSeguro,
          contratante: contratanteSeguro,
          mensagem: resultado.message || 'Erro ao enviar',
          status: 'erro',
          dispatchid,
          traceid,
          response: providerResponse ? JSON.stringify(providerResponse) : null,
          erro_tecnico: null,
          contexto: JSON.stringify(contextoObj),
        });

        stats.erros++;
        continue;
      }
      await sleep(100);
    } catch (error) {
      logger.error(`❌ Erro ao processar registro: ${error.message}`);
      await atualizarRegistro(tipo, registro.id, { status: 'erro' });

      // Só loga FALHA DE ENVIO!
      await LogService.registrarEnvio({
        numero_contrato: registro.numero_contrato || registro.contrato || null,
        campanhaid: campanhaId,
        campanhanome,
        numero: numeroSeguro,
        contratante: contratanteSeguro,
        mensagem: error.message || 'Erro desconhecido',
        status: 'erro',
        dispatchid: '-',
        traceid: '-',
        response: null,
        erro_tecnico: error.stack || error.message,
        contexto: JSON.stringify(contextoObj),
      });
      stats.erros++;
    }
  }
  return stats;
}

async function dispararTodas(numeroTeste = null, limite = 999999, campanhaId = null) {
  logger.info(
    `🚀 Iniciando envio de mensagens${numeroTeste ? ' (MODO TESTE)' : ''}`
  );
  const params = [];
  let where = 'ativa = true';
  if (campanhaId) {
    params.push(campanhaId);
    where += ` AND (codigo = $1 OR id::text = $1)`;
  }
  const { rows: campanhas } = await db.query(
    `SELECT * FROM campanhas WHERE ${where}`,
    params
  );
  if (!campanhas || campanhas.length === 0) {
    logger.warn('⚠️ Nenhuma campanha ativa encontrada.');
    return { total: 0, enviados: 0, erros: 0 };
  }

  const resultados = {
    total: 0,
    enviados: 0,
    erros: 0,
    pulados: 0,
    porTipo: {},
  };

  for (const campanha of campanhas) {
    const registrosTipo = await buscarRegistrosPorTipoCampanha(
      campanha.tipo,
      campanha.codigo
    );
    if (registrosTipo && registrosTipo.length > 0) {
      logger.info(
        `🔍 Encontrados ${registrosTipo.length} registros para campanha ${campanha.tipo} (${campanha.codigo})`
      );
      let registrosParaEnvio = registrosTipo;
      if (numeroTeste) {
        registrosParaEnvio = registrosTipo.map((r) => ({
          ...r,
          numero: numeroTeste,
          celular: numeroTeste,
        }));
      }
      const resultado = await processarEnvioCampanha(
        registrosParaEnvio.slice(0, limite),
        campanha,
        campanha.tipo,
        numeroTeste
      );
      resultados.total += resultado.total;
      resultados.enviados += resultado.enviados;
      resultados.erros += resultado.erros;
      resultados.pulados += resultado.pulados;
      resultados.porTipo[campanha.tipo] = resultado;
    } else {
      logger.info(
        `ℹ️ Nenhum registro pendente para campanha ${campanha.tipo} (${campanha.codigo})`
      );
    }
  }

  logger.info(
    `✅ Finalizado processamento de envio. Total: ${resultados.enviados}/${resultados.total} enviados, ${resultados.erros} erros, ${resultados.pulados} pulados.`
  );
  return resultados;
}

async function enviarMensagensReaisRedirecionadas(
  campanha,
  numeroRedirecionamento,
  limite = 1,
  marcarComoEnviado = false
) {
  const campanhaId = campanha.codigo;
  const registros = await buscarRegistrosPorTipoCampanha(campanha.tipo, campanhaId);
  const selecionados = registros.slice(0, limite).map((registro) => ({
    ...registro,
    numero: numeroRedirecionamento,
    celular: numeroRedirecionamento,
  }));

  const resultado = await processarEnvioCampanha(
    selecionados,
    campanha,
    campanha.tipo,
    numeroRedirecionamento
  );

  if (!marcarComoEnviado && selecionados.length > 0) {
    await Promise.all(
      selecionados.map((registro) =>
        atualizarRegistro(campanha.tipo, registro.id, {
          status: 'pendente',
          data_envio: null,
          dispatchid: null,
          traceid: null,
          response: null,
        })
      )
    );
  }

  return resultado;
}

async function temPendentesOuErro() {
  // Você pode expandir/adaptar conforme for surgindo mais tabelas/tipos
  const tabelas = ['aniversarios', 'lembretes', 'atrasos', 'suspensos'];
  for (const tabela of tabelas) {
    const res = await db.query(
      `SELECT 1 FROM ${tabela} WHERE status IN ('pendente', 'erro') LIMIT 1`
    );
    if (res.rows.length > 0) return true;
  }
  return false;
}

module.exports = {
  dispararTodas,
  enviarMensagensReaisRedirecionadas,
  buscarRegistrosPorTipoCampanha,
  processarEnvioCampanha,
  temPendentesOuErro,
};
