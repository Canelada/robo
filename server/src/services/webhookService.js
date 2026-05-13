const db = require('../database/database');
const logger = require('../config/logger');
const { sanitizeForLog } = require('./logService');

const READ_STATUSES = new Set(['read', 'lido', 'seen', 'visualizado']);
const DELIVERED_STATUSES = new Set([
  'delivered',
  'entregue',
  'received',
  'recebido',
]);
const FAILED_STATUSES = new Set([
  'failed',
  'failure',
  'undelivered',
  'rejected',
  'erro',
  'error',
]);

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

function normalizeStatus(status) {
  const normalized = String(status || '')
    .trim()
    .toLowerCase();

  if (READ_STATUSES.has(normalized)) return 'read';
  if (DELIVERED_STATUSES.has(normalized)) return 'delivered';
  if (FAILED_STATUSES.has(normalized)) return 'failed';
  if (['sent', 'enviado', 'submitted'].includes(normalized)) return 'sent';
  return normalized || 'unknown';
}

function normalizeWebhookEvent(provider, payload) {
  const event = payload?.event || payload?.message || payload?.data || payload || {};
  const status = normalizeStatus(
    firstValue(
      event.status,
      event.state,
      event.event,
      event.type,
      payload?.status,
      payload?.event
    )
  );

  return {
    provider: String(provider || payload?.provider || 'generic').toLowerCase(),
    eventType: firstValue(event.event, event.type, payload?.event, payload?.type, status),
    dispatchid: firstValue(
      event.dispatchid,
      event.dispatchId,
      event.messageId,
      event.id,
      payload?.dispatchid,
      payload?.dispatchId,
      payload?.messageId,
      payload?.id
    ),
    traceid: firstValue(
      event.traceid,
      event.traceId,
      event.tracedId,
      payload?.traceid,
      payload?.traceId,
      payload?.tracedId
    ),
    status,
    payload: sanitizeForLog(payload),
  };
}

function buildLogUpdate(event) {
  const assignments = ['delivery_status = $1', 'provider = COALESCE(provider, $2)', 'provider_event = $3', 'updated_at = NOW()'];
  const values = [event.status, event.provider, event.payload];

  if (event.status === 'delivered' || event.status === 'read') {
    assignments.push(`delivered_at = COALESCE(delivered_at, NOW())`);
  }

  if (event.status === 'read') {
    assignments.push(`read_at = COALESCE(read_at, NOW())`);
  }

  if (event.status === 'failed') {
    assignments.push(`status = 'erro'`);
  }

  return { assignments, values };
}

async function registrarWebhook(provider, payload) {
  const event = normalizeWebhookEvent(provider, payload);

  const { rows } = await db.query(
    `
      INSERT INTO provider_webhook_events (
        provider,
        event_type,
        dispatchid,
        traceid,
        status,
        payload
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `,
    [
      event.provider,
      event.eventType,
      event.dispatchid || null,
      event.traceid || null,
      event.status,
      event.payload,
    ]
  );

  if (!event.dispatchid && !event.traceid) {
    logger.warn(
      `[WEBHOOK] Evento ${rows[0].id} recebido sem dispatchid/traceid para provider ${event.provider}`
    );
    return { event: rows[0], logsAtualizados: 0 };
  }

  const { assignments, values } = buildLogUpdate(event);
  const filters = [];

  if (event.dispatchid) {
    values.push(event.dispatchid);
    filters.push(`dispatchid = $${values.length}`);
  }

  if (event.traceid) {
    values.push(event.traceid);
    filters.push(`traceid = $${values.length}`);
  }

  const updateResult = await db.query(
    `
      UPDATE logs_envios
      SET ${assignments.join(', ')}
      WHERE ${filters.join(' OR ')}
    `,
    values
  );

  return {
    event: rows[0],
    logsAtualizados: updateResult.rowCount,
  };
}

module.exports = {
  registrarWebhook,
  normalizeWebhookEvent,
};
