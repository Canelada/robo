const db = require('../database/database');
const logger = require('../config/logger');
const envioService = require('./envioService');

async function enqueueDispatch(payload = {}) {
  const { rows } = await db.query(
    `
      INSERT INTO dispatch_jobs (tipo, payload, status)
      VALUES ($1, $2, 'queued')
      RETURNING *
    `,
    ['disparar_todas', payload]
  );

  return rows[0];
}

async function claimNextJob() {
  const { rows } = await db.query(
    `
      UPDATE dispatch_jobs
      SET status = 'running',
          attempts = attempts + 1,
          locked_at = NOW(),
          started_at = COALESCE(started_at, NOW()),
          updated_at = NOW()
      WHERE id = (
        SELECT id
        FROM dispatch_jobs
        WHERE status IN ('queued', 'retry')
          AND attempts < max_attempts
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      RETURNING *
    `
  );

  return rows[0] || null;
}

async function finishJob(id, result) {
  await db.query(
    `
      UPDATE dispatch_jobs
      SET status = 'done',
          result = $1,
          finished_at = NOW(),
          updated_at = NOW()
      WHERE id = $2
    `,
    [result, id]
  );
}

async function failJob(job, error) {
  const retry = job.attempts < job.max_attempts;
  await db.query(
    `
      UPDATE dispatch_jobs
      SET status = $1,
          error_message = $2,
          locked_at = NULL,
          updated_at = NOW()
      WHERE id = $3
    `,
    [retry ? 'retry' : 'failed', error.message, job.id]
  );
}

async function processNextDispatchJob() {
  const job = await claimNextJob();
  if (!job) return null;

  try {
    logger.info(`[QUEUE] Processando job de disparo ${job.id}`);
    const payload = job.payload || {};
    const result = await envioService.dispararTodas(
      payload.numeroTeste || null,
      payload.limitePorCampanha || 999999,
      payload.campanhaId || null
    );
    await finishJob(job.id, result);
    logger.info(`[QUEUE] Job ${job.id} finalizado`);
    return { job, result };
  } catch (error) {
    logger.error(`[QUEUE] Erro no job ${job.id}: ${error.message}`);
    await failJob(job, error);
    return { job, error };
  }
}

async function listarJobs({ status, limit = 50, offset = 0 } = {}) {
  const params = [];
  const wheres = [];

  if (status) {
    params.push(status);
    wheres.push(`status = $${params.length}`);
  }

  params.push(limit);
  const limitParam = params.length;
  params.push(offset);
  const offsetParam = params.length;

  const whereClause = wheres.length ? `WHERE ${wheres.join(' AND ')}` : '';

  const { rows } = await db.query(
    `
      SELECT
        id,
        tipo,
        payload,
        status,
        attempts,
        max_attempts,
        locked_at,
        started_at,
        finished_at,
        error_message,
        result,
        created_at,
        updated_at
      FROM dispatch_jobs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${limitParam}
      OFFSET $${offsetParam}
    `,
    params
  );

  return rows;
}

async function obterResumoJobs() {
  const { rows } = await db.query(
    `
      SELECT status, COUNT(*)::int AS total
      FROM dispatch_jobs
      GROUP BY status
    `
  );

  return rows.reduce(
    (acc, row) => ({
      ...acc,
      [row.status]: row.total,
    }),
    { queued: 0, running: 0, retry: 0, failed: 0, done: 0 }
  );
}

module.exports = {
  enqueueDispatch,
  processNextDispatchJob,
  listarJobs,
  obterResumoJobs,
};
