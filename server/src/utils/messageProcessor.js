const logger = require('../config/logger');

function firstPresent(...values) {
  return values.find(
    (value) => value !== undefined && value !== null && value !== ''
  );
}

function extractContractFromText(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/\d{4,}/);
  return match?.[0] || null;
}

/**
 * Normaliza mensagens/logs do dashboard para os campos consumidos pelo frontend.
 * @param {Array} messages Array de registros vindos do banco.
 * @returns {Array} Registros com aliases de contrato preenchidos.
 */
const processMessages = (messages) => {
  if (!Array.isArray(messages)) {
    logger.error('processMessages recebeu dados inválidos:', typeof messages);
    return [];
  }

  return messages.map((message) => {
    try {
      const msg = { ...message };
      const contexto =
        msg.contexto && typeof msg.contexto === 'object' ? msg.contexto : {};
      const payload =
        msg.payload && typeof msg.payload === 'object' ? msg.payload : {};

      let numeroContrato = firstPresent(
        msg.numero_contrato,
        msg.numeroContrato,
        msg.contrato,
        msg.inscricao,
        contexto.numero_contrato,
        contexto.numeroContrato,
        contexto.contrato,
        contexto.inscricao,
        payload.numero_contrato,
        payload.numeroContrato,
        payload.contrato,
        payload.inscricao
      );

      if (!numeroContrato || numeroContrato === 'N/A') {
        numeroContrato =
          extractContractFromText(msg.payload) ||
          extractContractFromText(msg.campanhaId) ||
          extractContractFromText(msg.campanhaid) ||
          extractContractFromText(msg.mensagem) ||
          null;
      }

      if (
        (!numeroContrato || numeroContrato === 'N/A') &&
        msg.celular &&
        typeof msg.celular === 'string'
      ) {
        const match = msg.celular.match(/\d{4,}$/);
        numeroContrato = match?.[0] || null;
      }

      msg.numero_contrato = numeroContrato || 'N/A';
      msg.contrato = numeroContrato || 'N/A';
      msg.numeroContratoFormatado = numeroContrato || 'N/A';
      msg.inscricao = numeroContrato || 'N/A';
      msg.campanhaNome = msg.campanhaNome || msg.campanhanome;
      msg.createdAt = msg.createdAt || msg.created_at;
      msg.celular = msg.celular || msg.numero;

      return msg;
    } catch (error) {
      logger.error('Erro ao processar mensagem:', error);
      return {
        numero_contrato: 'N/A',
        contrato: 'N/A',
        numeroContratoFormatado: 'N/A',
        inscricao: 'N/A',
        celular: message?.celular || message?.numero || 'N/A',
        status: message?.status || 'N/A',
        ref:
          message?.campanhaNome ||
          message?.campanhanome ||
          message?.ref ||
          'N/A',
        createdAt:
          message?.createdAt || message?.created_at || new Date().toISOString(),
      };
    }
  });
};

module.exports = { processMessages };
