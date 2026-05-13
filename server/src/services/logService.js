// src/services/logService.js
const db = require('../database/database');

const SENSITIVE_KEYS = new Set([
  'linha_digitavel',
  'linhadigitavel',
  'codigo_barras',
  'codigobarras',
  'boleto',
  'barcode',
  'digitableline',
]);

function maskSensitiveValue(value) {
  if (value === null || value === undefined) return value;
  const raw = String(value);
  const digits = raw.replace(/\D/g, '');

  if (digits.length >= 30) {
    return `${digits.slice(0, 6)}...${digits.slice(-4)}`;
  }

  if (raw.length > 18) {
    return `${raw.slice(0, 6)}...${raw.slice(-4)}`;
  }

  return '***';
}

function sanitizeTextForLog(value) {
  if (!value) return value;
  return String(value)
    .replace(/\b\d{30,}\b/g, (match) => maskSensitiveValue(match))
    .replace(
      /(linha\s*digit[aá]vel|c[oó]digo\s*de\s*barras|boleto)\s*[:=-]?\s*([\d.\-\s]{20,})/gi,
      (match, label, sensitiveValue) =>
        `${label}: ${maskSensitiveValue(sensitiveValue)}`
    );
}

function sanitizeForLog(value) {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item));
  }

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        const normalizedKey = key
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');

        if (SENSITIVE_KEYS.has(normalizedKey)) {
          return [key, maskSensitiveValue(item)];
        }

        return [key, sanitizeForLog(item)];
      })
    );
  }

  if (typeof value === 'string') {
    return sanitizeTextForLog(value);
  }

  return value;
}

/**
 * Registra um envio na tabela logs_envios do PostgreSQL
 */
async function registrarEnvio(registro) {
  // Corrige campanhaid com aliases legados e genéricos.
  registro.campanhaid =
    registro.campanhaid ||
    registro.campanha_id ||
    registro.campanhaId ||
    registro.codigo ||
    null;

  // Garante nome da campanha sempre preenchido
  registro.campanhanome =
    registro.campanhanome ||
    registro.campanhaNome ||
    registro.campanha_nome ||
    'Campanha Desconhecida';

  // Garante que NUNCA grave sem campanhaid/campanhanome
  if (!registro.campanhaid || !registro.campanhanome) {
    console.error(
      '[LOGSERVICE][ERRO INSERT] Tentativa de inserir log SEM campanhaid/campanhanome',
      registro
    );
    return;
  }

  // Contratante é obrigatório: se vier vazio, preenche como "Desconhecido"
  if (!registro.contratante) {
    console.warn(
      '[LOGSERVICE][WARN] Contratante vazio! Substituindo por "Desconhecido".',
      registro
    );
    registro.contratante = 'Desconhecido';
  }

  // Sanitiza dados sensíveis antes de gravar logs (LGPD).
  const mensagemSafe = sanitizeTextForLog(registro.mensagem || '—');

  // Serialização segura para os campos JSON
  let responseSafe = sanitizeForLog(registro.response);
  if (typeof responseSafe === 'object') {
    try {
      responseSafe = JSON.stringify(responseSafe);
    } catch {
      responseSafe = null;
    }
  }

  let contextoSafe = sanitizeForLog(registro.contexto);
  if (typeof contextoSafe === 'object') {
    try {
      contextoSafe = JSON.stringify(contextoSafe);
    } catch {
      contextoSafe = null;
    }
  }

  // AJUSTE: Ordem dos campos igual ao SELECT/relatório!
  const sql = `
    INSERT INTO logs_envios (
      id,
      campanhaid,
      campanhanome,
      numero,
      contratante,
      mensagem,
      status,
      dispatchid,
      traceid,
      response,
      created_at,
      updated_at,
      erro_tecnico,
      contexto,
      numero_contrato
    ) VALUES (
      DEFAULT,     -- id serial
      $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW(), $10, $11, $12
    )
  `;
  const values = [
    registro.campanhaid,
    registro.campanhanome,
    registro.numero || '—',
    registro.contratante || 'Desconhecido',
    mensagemSafe,
    registro.status || '—',
    registro.dispatchid || '—',
    registro.traceid || '—',
    responseSafe,
    registro.erro_tecnico || '',
    contextoSafe,
    registro.numero_contrato || null,
  ];

  try {
    await db.query(sql, values);
  } catch (err) {
    console.error('[LOGSERVICE][ERRO INSERT]', err.message || err, registro);
  }
}

module.exports = {
  registrarEnvio,
  sanitizeForLog,
  sanitizeTextForLog,
};
