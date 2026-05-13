const axios = require('axios');
const logger = require('../config/logger');
const { formatarTelefone } = require('../utils/utils');

function renderTemplate(template, tokens = {}) {
  if (!template) return '';

  return Object.entries(tokens).reduce((message, [key, value]) => {
    if (value === undefined || value === null) return message;
    return message.replace(new RegExp(`{{\\s*${key}\\s*}}`, 'g'), String(value));
  }, template);
}

function buildTextMessage({ template, tokens, fallbackText }) {
  return renderTemplate(template || fallbackText, tokens) || fallbackText || '';
}

function normalizePhone(value) {
  const formatted = formatarTelefone(value);
  return formatted?.startsWith('+') ? formatted : `+${formatted}`;
}

function resolveProvider(provider) {
  return String(provider || process.env.MESSAGING_PROVIDER || 'zenvia')
    .trim()
    .toLowerCase();
}

async function sendZenvia({ to, text, templateId, tokens }) {
  const apiToken = process.env.ZENVIA_API_TOKEN;
  const from = process.env.ZENVIA_FROM;
  const baseUrl = process.env.ZENVIA_BASE_URL || 'https://api.zenvia.com/v2';

  if (!apiToken || !from) {
    throw new Error('Zenvia requer ZENVIA_API_TOKEN e ZENVIA_FROM');
  }

  const payload = {
    from,
    to,
    contents: templateId
      ? [
          {
            type: 'template',
            templateId,
            fields: tokens,
          },
        ]
      : [
          {
            type: 'text',
            text,
          },
        ],
  };

  const response = await axios.post(`${baseUrl}/channels/whatsapp/messages`, payload, {
    headers: {
      'X-API-TOKEN': apiToken,
      'Content-Type': 'application/json',
    },
  });

  return {
    provider: 'zenvia',
    data: response.data,
    dispatchId: response.data?.id,
    traceId: response.headers['x-request-id'],
  };
}

async function sendBlip({ to, text, templateId, tokens }) {
  const contractId = process.env.BLIP_CONTRACT_ID;
  const authKey = process.env.BLIP_AUTH_KEY;

  if (!contractId || !authKey) {
    throw new Error('Blip requer BLIP_CONTRACT_ID e BLIP_AUTH_KEY');
  }

  const payload = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    to: `${to.replace(/^\+/, '')}@wa.gw.msging.net`,
    type: templateId ? 'application/json' : 'text/plain',
    content: templateId
      ? {
          type: 'template',
          template: templateId,
          parameters: tokens,
          text,
        }
      : text,
  };

  const response = await axios.post(
    `https://${contractId}.http.msging.net/messages`,
    payload,
    {
      headers: {
        Authorization: authKey.startsWith('Key ') ? authKey : `Key ${authKey}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return {
    provider: 'blip',
    data: response.data,
    dispatchId: payload.id,
    traceId: response.headers['x-request-id'],
  };
}

async function sendTotalVoice({ to, text }) {
  const accessToken = process.env.TOTALVOICE_ACCESS_TOKEN;
  const baseUrl = process.env.TOTALVOICE_BASE_URL || 'https://voice-api.zenvia.com';

  if (!accessToken) {
    throw new Error('TotalVoice requer TOTALVOICE_ACCESS_TOKEN');
  }

  const response = await axios.post(
    `${baseUrl}/sms`,
    {
      numero_destino: to,
      mensagem: text,
    },
    {
      headers: {
        'Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
    }
  );

  return {
    provider: 'totalvoice',
    data: response.data,
    dispatchId: response.data?.dados?.id || response.data?.id,
    traceId: response.headers['x-request-id'],
  };
}

async function enviarMensagem({
  provider,
  to,
  template,
  templateId,
  tokens = {},
  fallbackText,
}) {
  const selectedProvider = resolveProvider(provider);
  const normalizedTo = normalizePhone(to);
  const text = buildTextMessage({ template, tokens, fallbackText });

  if (!normalizedTo || normalizedTo.length < 12) {
    return {
      success: false,
      message: 'Telefone inválido',
      provider: selectedProvider,
    };
  }

  try {
    const senderByProvider = {
      zenvia: sendZenvia,
      blip: sendBlip,
      totalvoice: sendTotalVoice,
    };

    const sender = senderByProvider[selectedProvider];
    if (!sender) {
      throw new Error(`Provedor de mensageria não suportado: ${selectedProvider}`);
    }

    const result = await sender({
      to: normalizedTo,
      text,
      templateId,
      tokens,
    });

    logger.info(
      `✅ Mensagem enviada via ${selectedProvider} para ${normalizedTo}`
    );

    return {
      success: true,
      ...result,
    };
  } catch (error) {
    logger.error(
      `❌ Erro ao enviar via ${selectedProvider}: ${
        error.response?.data ? JSON.stringify(error.response.data) : error.message
      }`
    );

    return {
      success: false,
      provider: selectedProvider,
      message:
        error.response?.data?.message ||
        error.response?.data?.mensagem ||
        error.message ||
        'Erro desconhecido no provedor de mensageria',
      data: error.response?.data,
      traceId: error.response?.headers?.['x-request-id'],
    };
  }
}

module.exports = {
  enviarMensagem,
  renderTemplate,
};
