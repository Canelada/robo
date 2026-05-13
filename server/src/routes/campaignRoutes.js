const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../database/database');
const { requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

const normalizeCampaignBody = (req, res, next) => {
  ['nome', 'codigo', 'tipo', 'provider', 'template_id', 'template_mensagem', 'canal'].forEach(
    (field) => {
      if (typeof req.body[field] === 'string') {
        req.body[field] = req.body[field].trim();
      }
    }
  );

  if (req.body.codigo) {
    req.body.codigo = String(req.body.codigo).toUpperCase().replace(/\s+/g, '_');
  }
  if (req.body.tipo) {
    req.body.tipo = String(req.body.tipo).toUpperCase().replace(/\s+/g, '_');
  }
  if (req.body.template_id === '') req.body.template_id = null;
  if (req.body.template_mensagem === '') req.body.template_mensagem = null;

  next();
};

const validateCampaignCreate = (req, res, next) => {
  const errors = [];
  const providers = new Set(['zenvia', 'blip', 'totalvoice']);
  const canais = new Set(['whatsapp', 'sms']);

  if (!req.body.nome || String(req.body.nome).length < 2) {
    errors.push({ path: 'nome', msg: 'Nome é obrigatório e deve ter ao menos 2 caracteres' });
  }

  if (!req.body.codigo || String(req.body.codigo).length < 2) {
    errors.push({ path: 'codigo', msg: 'Código é obrigatório e deve ter ao menos 2 caracteres' });
  }

  if (String(req.body.codigo || '').length > 80) {
    errors.push({ path: 'codigo', msg: 'Código deve ter no máximo 80 caracteres' });
  }

  if (!req.body.tipo || String(req.body.tipo).length < 2) {
    errors.push({ path: 'tipo', msg: 'Tipo é obrigatório e deve ter ao menos 2 caracteres' });
  }

  if (String(req.body.tipo || '').length > 50) {
    errors.push({ path: 'tipo', msg: 'Tipo deve ter no máximo 50 caracteres' });
  }

  if (req.body.provider && !providers.has(req.body.provider)) {
    errors.push({ path: 'provider', msg: 'Provedor inválido' });
  }

  if (req.body.canal && !canais.has(req.body.canal)) {
    errors.push({ path: 'canal', msg: 'Canal inválido' });
  }

  if (errors.length > 0) {
    return res.status(400).json({
      erro: errors[0].msg,
      errors,
    });
  }

  return next();
};

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

router.get('/', async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, nome, codigo, provider, template_id, template_mensagem,
            canal, tipo, ativa, created_at, updated_at
     FROM campanhas
     ORDER BY tipo, nome`
  );
  res.json(rows);
});

router.post(
  '/',
  requireAdmin,
  normalizeCampaignBody,
  validateCampaignCreate,
  async (req, res) => {
    try {
      const {
        nome,
        codigo,
        tipo,
        provider = 'zenvia',
        template_id = null,
        template_mensagem = null,
        canal = 'whatsapp',
        ativa = true,
      } = req.body;

      const { rows } = await db.query(
        `
          INSERT INTO campanhas (
            nome,
            codigo,
            provider,
            template_id,
            template_mensagem,
            canal,
            tipo,
            ativa
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING id, nome, codigo, provider, template_id, template_mensagem,
                    canal, tipo, ativa, created_at, updated_at
        `,
        [
          nome,
          codigo,
          provider,
          template_id,
          template_mensagem,
          canal,
          tipo,
          ativa,
        ]
      );

      return res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ erro: 'Código de campanha já cadastrado' });
      }

      return res.status(500).json({ erro: 'Erro ao criar campanha' });
    }
  }
);

router.put(
  '/:id',
  requireAdmin,
  [
    param('id').isString().trim().notEmpty(),
    body('provider').optional().isIn(['zenvia', 'blip', 'totalvoice']),
    body('template_id').optional({ nullable: true }).isString(),
    body('template_mensagem').optional({ nullable: true }).isString(),
    body('canal').optional().isIn(['whatsapp', 'sms']),
    body('ativa').optional().isBoolean(),
    validate,
  ],
  async (req, res) => {
    const allowedFields = [
      'provider',
      'template_id',
      'template_mensagem',
      'canal',
      'ativa',
    ];
    const updates = [];
    const values = [];

    allowedFields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        values.push(req.body[field]);
        updates.push(`${field} = $${values.length}`);
      }
    });

    if (updates.length === 0) {
      return res.status(400).json({ erro: 'Nenhum campo para atualizar' });
    }

    values.push(req.params.id);

    const { rows } = await db.query(
      `
        UPDATE campanhas
        SET ${updates.join(', ')},
            updated_at = NOW()
        WHERE id::text = $${values.length} OR codigo = $${values.length}
        RETURNING id, nome, codigo, provider, template_id, template_mensagem,
                  canal, tipo, ativa, created_at, updated_at
      `,
      values
    );

    if (rows.length === 0) {
      return res.status(404).json({ erro: 'Campanha não encontrada' });
    }

    return res.json(rows[0]);
  }
);

router.delete(
  '/:id',
  requireAdmin,
  [param('id').isString().trim().notEmpty(), validate],
  async (req, res) => {
    const client = await db.connect();

    try {
      await client.query('BEGIN');

      const { rows: campaignRows } = await client.query(
        `
          SELECT id, codigo
          FROM campanhas
          WHERE id::text = $1 OR codigo = $1
          LIMIT 1
        `,
        [req.params.id]
      );

      const campaign = campaignRows[0];
      if (!campaign) {
        await client.query('ROLLBACK');
        return res.status(404).json({ erro: 'Campanha não encontrada' });
      }

      const usageQueries = await Promise.all([
        client.query('SELECT COUNT(*) FROM logs_envios WHERE campanhaid = $1', [
          campaign.codigo,
        ]),
        client.query('SELECT COUNT(*) FROM aniversarios WHERE campanha_id = $1', [
          campaign.codigo,
        ]),
        client.query('SELECT COUNT(*) FROM lembretes WHERE campanha_id = $1', [
          campaign.codigo,
        ]),
        client.query('SELECT COUNT(*) FROM atrasos WHERE campanha_id = $1', [
          campaign.codigo,
        ]),
        client.query('SELECT COUNT(*) FROM suspensos WHERE campanha_id = $1', [
          campaign.codigo,
        ]),
      ]);

      const totalUso = usageQueries.reduce(
        (total, result) => total + Number(result.rows[0]?.count || 0),
        0
      );

      if (totalUso > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          erro:
            'Campanha possui histórico ou registros vinculados. Desative a campanha para preservar os dados.',
          totalUso,
        });
      }

      const { rows } = await client.query(
        `
          DELETE FROM campanhas
          WHERE id = $1
          RETURNING id, nome, codigo, provider, template_id, template_mensagem,
                    canal, tipo, ativa, created_at, updated_at
        `,
        [campaign.id]
      );

      await client.query('COMMIT');
      return res.json(rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      return res.status(500).json({ erro: 'Erro ao apagar campanha' });
    } finally {
      client.release();
    }
  }
);

module.exports = router;
