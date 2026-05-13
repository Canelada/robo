const express = require('express');
const router = express.Router();
const LogService = require('../services/logService');
const db = require('../database/database');

// Obter logs com paginação e filtros
router.get('/', async (req, res) => {
  try {
    const {
      tipo,
      status,
      dataInicio,
      dataFim,
      numero_contrato,
      numero,
      campanhaId,
      page = 1,
      limit = 20,
    } = req.query;

    const result = await LogService.obterLogs({
      tipo,
      status,
      dataInicio,
      dataFim,
      numero_contrato,
      numero,
      campanhaId,
      page: parseInt(page),
      limit: parseInt(limit),
    });

    res.json(result);
  } catch (error) {
    console.error('Erro ao buscar logs:', error);
    res.status(500).json({ error: 'Erro ao buscar logs' });
  }
});

// Obter detalhes de um log específico (Postgres)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await db.query(
      'SELECT * FROM logs_envios WHERE id = $1',
      [id]
    );
    const log = rows[0];

    if (!log) {
      return res.status(404).json({ error: 'Log não encontrado' });
    }

    res.json(log);
  } catch (error) {
    console.error('Erro ao buscar log:', error);
    res.status(500).json({ error: 'Erro ao buscar log' });
  }
});

// Registrar um novo log manualmente
router.post('/', async (req, res) => {
  try {
    const { logTipo, ...dados } = req.body;

    let result;
    switch (logTipo) {
      case 'envio':
        result = await LogService.registrarEnvio(dados);
        break;
      case 'processamento':
        result = await LogService.registrarProcessamento(dados);
        break;
      case 'erro':
        result = await LogService.registrarErro(
          dados.origem,
          dados.erro,
          dados
        );
        break;
      case 'sincronizacao':
        result = await LogService.registrarSincronizacao(
          dados.tipo,
          dados.detalhes,
          dados.sucesso
        );
        break;
      default:
        return res.status(400).json({ error: 'Tipo de log inválido' });
    }

    res.status(201).json(result);
  } catch (error) {
    console.error('Erro ao criar log:', error);
    res.status(500).json({ error: 'Erro ao criar log' });
  }
});

module.exports = router;
