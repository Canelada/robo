// src/controllers/dashboardController.js

const db = require('../database/database');
const logger = require('../config/logger');
const { processMessages } = require('../utils/messageProcessor');

// Helper para filtro de datas
function addDateClause(params, dataInicio, dataFim, columnName = 'created_at') {
  if (!dataInicio || !dataFim) return '';
  const startDate = new Date(dataInicio);
  const endDate = new Date(dataFim);
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    logger.warn('Datas inválidas recebidas:', { dataInicio, dataFim });
    return { error: 'Formato de data inválido' };
  }
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);
  params.push(startDate.toISOString(), endDate.toISOString());
  return `${columnName} BETWEEN $${params.length - 1} AND $${params.length}`;
}

function buildLogsWhere(params, { dataInicio, dataFim, contrato, celular } = {}) {
  const clauses = [];
  const dateClause = addDateClause(params, dataInicio, dataFim);
  if (dateClause.error) return dateClause;
  if (dateClause) clauses.push(dateClause);

  if (contrato) {
    params.push(`%${contrato}%`);
    clauses.push(`numero_contrato ILIKE $${params.length}`);
  }

  if (celular) {
    params.push(`%${celular}%`);
    clauses.push(`numero ILIKE $${params.length}`);
  }

  return clauses.length > 0 ? clauses.join(' AND ') : 'TRUE';
}

// --- Dashboard principal (KPIs + mensagens) ---
exports.getDashboard = async (req, res) => {
  try {
    const { dataInicio, dataFim } = req.query;
    logger.info('Parâmetros recebidos em getDashboard:', {
      dataInicio,
      dataFim,
    });

    const params = [];
    const where = buildLogsWhere(params, { dataInicio, dataFim });
    if (where.error) return res.status(400).json({ erro: where.error });

    // Mensagens (logs de envio)
    const { rows: messages } = await db.query(
      `SELECT * FROM logs_envios WHERE ${where} ORDER BY created_at DESC LIMIT 1000`,
      params
    );

    // KPIs
    const totalEnviados = messages.length;
    const sucessos = messages.filter((msg) =>
      ['delivered', 'success', 'read', 'enviado'].includes(msg.status)
    ).length;
    const taxaSucesso = totalEnviados ? (sucessos / totalEnviados) * 100 : 0;
    const campanhasUnicas = new Set(messages.map((msg) => msg.campanhaid));
    // Campanhas ativas
    const {
      rows: [campanhasAtivasRow],
    } = await db.query(
      `SELECT COUNT(*) FROM campanhas WHERE ativa = true`
    );
    const campanhasAtivas = parseInt(campanhasAtivasRow.count) || 0;

    const kpi = {
      totalEnviados,
      taxaSucesso,
      totalCampanhas: campanhasUnicas.size || 0,
      campanhasAtivas,
      variacao: {
        campanhas: 0,
        enviados: 0,
        ativas: 0,
        sucesso: 0,
      },
    };

    const processedMessages = processMessages(messages);

    res.json({ kpi, messages: processedMessages });
  } catch (error) {
    logger.error('Erro ao processar dashboard:', error);
    res.status(500).json({ erro: 'Erro ao processar dados do dashboard' });
  }
};

// --- Mensagens com filtros e paginação ---
exports.getMessages = async (req, res) => {
  try {
    const {
      dataInicio,
      dataFim,
      limit = 500,
      skip = 0,
      withMetadata,
      contrato,
      celular,
    } = req.query;
    logger.info('Parâmetros recebidos em getMessages:', {
      dataInicio,
      dataFim,
      limit,
      skip,
    });

    const params = [];
    const where = buildLogsWhere(params, {
      dataInicio,
      dataFim,
      contrato,
      celular,
    });
    if (where.error) return res.status(400).json({ erro: where.error });

    // Busca paginada
    params.push(parseInt(skip), parseInt(limit));
    const { rows: messages } = await db.query(
      `SELECT * FROM logs_envios WHERE ${where} ORDER BY created_at DESC OFFSET $${params.length - 1} LIMIT $${params.length}`,
      params
    );
    const { rows: totalCountRows } = await db.query(
      `SELECT COUNT(*) FROM logs_envios WHERE ${where}`,
      params.slice(0, -2)
    );
    const totalCount = parseInt(totalCountRows[0]?.count) || 0;

    const processedMessages = processMessages(messages);

    const responseData =
      withMetadata === 'true'
        ? {
            data: processedMessages,
            pagination: {
              total: totalCount,
              limit: parseInt(limit),
              skip: parseInt(skip),
              hasMore: totalCount > parseInt(skip) + parseInt(limit),
            },
          }
        : processedMessages;

    res.json(responseData);
  } catch (error) {
    logger.error('Erro ao buscar mensagens:', error);
    res.status(500).json({ erro: 'Erro ao buscar mensagens' });
  }
};

// --- KPIs por período (para gráfico diário) ---
exports.getEnviosPorPeriodo = async (req, res) => {
  try {
    const { dias, dataInicio, dataFim } = req.query;
    logger.info('Parâmetros getEnviosPorPeriodo:', {
      dias,
      dataInicio,
      dataFim,
    });

    // Definir o período
    let startDate, endDate;

    if (dataInicio && dataFim) {
      const dateClause = addDateClause([], dataInicio, dataFim);
      if (dateClause.error)
        return res.status(400).json({ erro: dateClause.error });
      startDate = new Date(dataInicio);
      endDate = new Date(dataFim);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
    } else if (dias) {
      endDate = new Date();
      startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(dias));
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
    } else {
      endDate = new Date();
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
    }

    const params = [];
    const where = [
      addDateClause(params, startDate.toISOString(), endDate.toISOString()),
    ].filter(Boolean).join(' AND ');

    const { rows } = await db.query(
      `SELECT to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') as data,
        COUNT(*) as quantidade,
        SUM(CASE WHEN status IN ('delivered', 'success', 'read', 'enviado') THEN 1 ELSE 0 END) as sucessos,
        SUM(CASE WHEN status IN ('erro', 'falha', 'failed', 'error') THEN 1 ELSE 0 END) as erros,
        SUM(CASE
          WHEN status NOT IN ('delivered', 'success', 'read', 'enviado', 'erro', 'falha', 'failed', 'error') OR status IS NULL
          THEN 1 ELSE 0
        END) as espera
      FROM logs_envios
      WHERE ${where}
      GROUP BY data
      ORDER BY data ASC`,
      params
    );

    const enviosPorDia = rows.map((item) => ({
      data: item.data,
      quantidade: parseInt(item.quantidade),
      sucessos: parseInt(item.sucessos),
      erros: parseInt(item.erros),
      espera: parseInt(item.espera),
      taxaSucesso:
        item.quantidade > 0 ? (item.sucessos / item.quantidade) * 100 : 0,
      dataFormatada: item.data
        ? `${item.data.substr(8, 2)}/${item.data.substr(5, 2)}`
        : '',
    }));

    res.json(enviosPorDia);
  } catch (error) {
    logger.error('Erro ao buscar envios por período:', error);
    res.status(500).json({ erro: 'Erro ao buscar envios por período' });
  }
};

// --- Campanhas ativas e estatísticas ---
exports.getCampanhas = async (req, res) => {
  try {
    const params = [];
    const { rows: campanhas } = await db.query(
      `SELECT * FROM campanhas WHERE ativa = true`,
      params
    );
    // Para cada campanha, buscar estatísticas
    const campanhasProcessadas = await Promise.all(
      campanhas.map(async (c) => {
        return {
          ...c,
          ativa: !!c.ativa,
        };
      })
    );
    logger.info(`Campanhas encontradas: ${campanhasProcessadas.length}`);
    res.json(campanhasProcessadas);
  } catch (error) {
    logger.error('Erro ao buscar campanhas:', error);
    res.status(500).json({ erro: 'Erro ao buscar campanhas' });
  }
};

// --- Status do sistema (pendências, último envio, etc) ---
exports.getSystemStatus = async (req, res) => {
  try {
    // Contar pendências
    const tabelas = ['aniversarios', 'lembretes', 'atrasos', 'suspensos'];
    const pendencias = {};
    let total = 0;
    for (const tabela of tabelas) {
      const { rows } = await db.query(
        `SELECT COUNT(*) FROM ${tabela} WHERE status = 'pendente'`
      );
      pendencias[tabela] = parseInt(rows[0].count) || 0;
      total += pendencias[tabela];
    }
    pendencias.total = total;

    // Último envio
    const { rows: ultEnvioRows } = await db.query(
      `SELECT * FROM logs_envios ORDER BY created_at DESC LIMIT 1`
    );
    const ultimoEnvio = ultEnvioRows[0] || null;

    // Envios hoje
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const enviosHojeParams = [];
    enviosHojeParams.push(hoje.toISOString());
    const { rows: enviosHojeRows } = await db.query(
      `SELECT COUNT(*) FROM logs_envios WHERE created_at >= $${enviosHojeParams.length}`,
      enviosHojeParams
    );
    const enviosHoje = parseInt(enviosHojeRows[0]?.count) || 0;

    res.json({
      pendencias,
      execucao: {
        ultimoEnvio: ultimoEnvio ? ultimoEnvio.created_at : null,
        enviosHoje,
        campanhaAtual: ultimoEnvio ? ultimoEnvio.campanhanome : null,
      },
    });
  } catch (error) {
    logger.error('Erro ao obter status do sistema:', error);
    res.status(500).json({ erro: 'Erro ao obter status do sistema' });
  }
};

// --- Enviar logs de envio (paginação) ---
exports.getLogsEnvio = async (req, res) => {
  try {
    const { limit = 500, dataInicio, dataFim } = req.query;
    logger.info('Parâmetros getLogsEnvio:', { limit, dataInicio, dataFim });

    const params = [];
    let where = buildLogsWhere(params, { dataInicio, dataFim });
    const dateClause = where;
    if (dateClause.error && (dataInicio || dataFim))
      return res.status(400).json({ erro: dateClause.error });

    params.push(parseInt(limit));
    const { rows: logs } = await db.query(
      `SELECT * FROM logs_envios WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );

    const processedLogs = processMessages(logs);

    logger.info(`Logs de envio encontrados: ${logs.length}`);
    res.json(processedLogs);
  } catch (error) {
    logger.error('Erro ao buscar logs de envio:', error);
    res.status(500).json({ erro: 'Erro ao buscar logs de envio' });
  }
};
