const db = require('../database/database');
const { runMigrations } = require('../database/migrate');
const fs = require('fs');
const path = require('path');

// Códigos internos de campanhas. Os templates externos ficam no banco/env.
const CAMPAIGN_MAPPING = {
  ANI: 'ANI_ANIVERSARIO',
  CDB: 'CDB_COBRANCA',
  'CDB-VENCER': 'CDB_VENCER_CONTRATO',
  'ATRCDB-COBRANCA': 'ATRCDB_COBRANCA',
  'ATRCDB-PARCELA': 'ATRCDB_PARCELA',
  'CONTRATO-MANUTENCAO': 'CONTRATO_MANUTENCAO',
  SUS: 'SUS_SUSPENSAO',
};

// Configurações de processamento
const CONFIG = {
  batchSize: 100, // Tamanho do lote para processamento
  debugMode: process.env.DEBUG_MODE === 'true',
  forceUpdate: process.env.FORCE_UPDATE === 'true',
};

/**
 * Função auxiliar para formatar números de telefone
 * @param {string} telefone Número de telefone
 * @returns {string} Número formatado
 */
function formatarTelefone(telefone) {
  if (!telefone) return null;

  // Remover caracteres não numéricos
  let numero = telefone.replace(/\D/g, '');

  // Verificar se é um número válido (mínimo 10 dígitos)
  if (numero.length < 10) return null;

  // Adicionar o prefixo 55 se não existir
  if (numero.length === 10 || numero.length === 11) {
    numero = `55${numero}`;
  } else if (numero.length > 13) {
    numero = numero.substring(0, 13); // Limitar a 13 caracteres (55 + DDD + número)
  }

  return numero;
}

/**
 * Determina a campanha apropriada com base no tipo e tipo_mensalidade
 * @param {string} tipoMensalidade O tipo de mensalidade
 * @param {string} tipo O tipo do registro
 * @returns {string} O ID da campanha correspondente
 */
function determinarCampanhaPorTipo(tipoMensalidade, tipo) {
  // Normalizar os valores para evitar problemas com acentos e case
  const tipoNorm = (tipo || '').toUpperCase().trim();
  const tipoMensalidadeLower = (tipoMensalidade || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .trim();

  // Se não houver tipo ou tipo_mensalidade definidos
  if (!tipo && !tipoMensalidade) {
    return CAMPAIGN_MAPPING['ANI'];
  }

  // Para registros de tipo SUS
  if (tipoNorm === 'SUS') {
    return CAMPAIGN_MAPPING['SUS'];
  }

  // Para aniversários sem mensalidade
  if (tipoNorm === 'ANI') {
    return CAMPAIGN_MAPPING['ANI'];
  }

  // Regras genéricas por contrato/título.
  if (
    tipoMensalidadeLower.includes('manutencao') &&
    tipoMensalidadeLower.includes('contrato')
  ) {
    if (tipoNorm === 'ATRCDB') {
      return CAMPAIGN_MAPPING['CONTRATO-MANUTENCAO'];
    }
    return CAMPAIGN_MAPPING['CDB-VENCER'];
  }

  if (tipoMensalidadeLower.includes('parcela')) {
    return CAMPAIGN_MAPPING['ATRCDB-PARCELA'];
  }

  // REGRAS GERAIS POR TIPO
  if (tipoNorm === 'ATRCDB') {
    return CAMPAIGN_MAPPING['ATRCDB-COBRANCA'];
  } else if (tipoNorm === 'CDB') {
    return CAMPAIGN_MAPPING['CDB'];
  }

  // Caso não encontre correspondência específica
  return null;
}

/**
 * Função para registrar logs mais detalhados quando em modo debug
 */
function debug(...args) {
  if (CONFIG.debugMode) {
    console.log(`[DEBUG] [${new Date().toISOString()}]`, ...args);
  }
}

/**
 * Processa dados em lotes para melhor desempenho
 * @param {Array} rows Linhas para processar
 * @param {Function} processFunction Função que processa cada linha
 */
async function processarEmLotes(rows, processFunction) {
  let importados = 0;
  let atualizados = 0;
  let ignorados = 0;

  // Processar em lotes para não sobrecarregar o banco
  for (let i = 0; i < rows.length; i += CONFIG.batchSize) {
    const lote = rows.slice(i, i + CONFIG.batchSize);
    console.log(
      `🔄 Processando lote ${Math.floor(i / CONFIG.batchSize) + 1}/${Math.ceil(
        rows.length / CONFIG.batchSize
      )} (${lote.length} registros)`
    );

    // Processar cada item do lote
    const promises = lote.map(async (row) => {
      try {
        const resultado = await processFunction(row);
        if (resultado === 'importado') importados++;
        else if (resultado === 'atualizado') atualizados++;
        else if (resultado === 'ignorado') ignorados++;
      } catch (err) {
        debug(`Erro ao processar registro: ${err.message}`, row);
        ignorados++;
      }
    });

    await Promise.all(promises);
  }

  return { importados, atualizados, ignorados };
}

const REQUIRED_DATABASE_SCHEMA = {
  campanhas: [
    'id',
    'nome',
    'codigo',
    'provider',
    'template_id',
    'template_mensagem',
    'canal',
    'tipo',
    'ativa',
    'created_at',
    'updated_at',
  ],
  usuarios: [
    'id',
    'nome',
    'email',
    'senha_hash',
    'role',
    'ativo',
    'ultimo_login_at',
    'created_at',
    'updated_at',
  ],
  auth_sessoes: [
    'id',
    'usuario_id',
    'token_hash',
    'expires_at',
    'revoked_at',
    'created_at',
  ],
  auth_identidades: [
    'id',
    'usuario_id',
    'provider',
    'provider_user_id',
    'email',
    'created_at',
    'updated_at',
  ],
  aniversarios: [
    'id',
    'numero_contrato',
    'contratante',
    'nome_cliente',
    'celular',
    'dia',
    'mes',
    'data_aniversario',
    'campanha_id',
    'status',
    'data_envio',
    'dispatchid',
    'traceid',
    'response',
    'created_at',
    'updated_at',
  ],
  lembretes: [
    'id',
    'numero_contrato',
    'contratante',
    'celular',
    'tipo',
    'vencimento',
    'linha_digitavel',
    'tipo_mensalidade',
    'valor_titulo',
    'nome_pacote',
    'campanha_id',
    'status',
    'data_envio',
    'dispatchid',
    'traceid',
    'response',
    'created_at',
    'updated_at',
  ],
  atrasos: [
    'id',
    'numero_contrato',
    'contratante',
    'celular',
    'tipo',
    'vencimento',
    'linha_digitavel',
    'tipo_mensalidade',
    'valor_titulo',
    'nome_pacote',
    'campanha_id',
    'status',
    'data_envio',
    'dispatchid',
    'traceid',
    'response',
    'created_at',
    'updated_at',
  ],
  suspensos: [
    'id',
    'numero_contrato',
    'contratante',
    'celular',
    'tipo',
    'data_suspensao',
    'campanha_id',
    'status',
    'data_envio',
    'dispatchid',
    'traceid',
    'response',
    'created_at',
    'updated_at',
  ],
  logs_envios: [
    'id',
    'campanhaid',
    'campanhanome',
    'numero',
    'contratante',
    'mensagem',
    'status',
    'dispatchid',
    'traceid',
    'response',
    'erro_tecnico',
    'contexto',
    'numero_contrato',
    'provider',
    'delivery_status',
    'delivered_at',
    'read_at',
    'provider_event',
    'created_at',
    'updated_at',
  ],
  sincronizacoes: [
    'id',
    'tipo',
    'importados',
    'atualizados',
    'ignorados',
    'total',
    'duracao_segundos',
    'data_execucao',
  ],
  dispatch_jobs: [
    'id',
    'tipo',
    'payload',
    'status',
    'attempts',
    'max_attempts',
    'locked_at',
    'started_at',
    'finished_at',
    'error_message',
    'result',
    'created_at',
    'updated_at',
  ],
  provider_webhook_events: [
    'id',
    'provider',
    'event_type',
    'dispatchid',
    'traceid',
    'status',
    'payload',
    'received_at',
  ],
};

async function getTableColumns(tableName) {
  const { rows } = await db.query(
    `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position
    `,
    [tableName]
  );

  return rows.map((row) => row.column_name);
}

async function assertDatabaseSchema() {
  const errors = [];

  for (const [tableName, expectedColumns] of Object.entries(
    REQUIRED_DATABASE_SCHEMA
  )) {
    const actualColumns = await getTableColumns(tableName);

    if (actualColumns.length === 0) {
      errors.push(`Tabela ausente: ${tableName}`);
      continue;
    }

    const missingColumns = expectedColumns.filter(
      (column) => !actualColumns.includes(column)
    );

    if (missingColumns.length > 0) {
      errors.push(
        `Tabela ${tableName} sem colunas: ${missingColumns.join(', ')}`
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }
}

/**
 * Garante que o schema oficial foi aplicado e valida a estrutura.
 */
async function verificarEstruturaBanco() {
  console.log('🔄 Verificando estrutura do banco de destino...');

  try {
    await runMigrations();
    await assertDatabaseSchema();

    // Verificar campanhas padrão
    await verificarCampanhasPadrao();

    console.log('✅ Estrutura do banco verificada com sucesso!');
    return true;
  } catch (error) {
    console.error('❌ Erro ao verificar estrutura do banco:', error.message);
    return false;
  }
}

/**
 * Verifica e insere campanhas padrão no banco de destino se não existirem
 */
async function verificarCampanhasPadrao() {
  console.log('🔄 Verificando campanhas padrão...');

  const campanhasPadrao = [
    {
      nome: 'Aniversário',
      codigo: CAMPAIGN_MAPPING.ANI,
      tipo: 'ANI',
      ativa: true,
      template: 'Olá {{nomeCliente}}, feliz aniversário!',
    },
    {
      nome: 'Cobrança recorrente',
      codigo: CAMPAIGN_MAPPING.CDB,
      tipo: 'CDB',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, seu título vence em {{data}}. Código: {{codigoBarras}}',
    },
    {
      nome: 'Vencer 5 Dias Contrato',
      codigo: CAMPAIGN_MAPPING['CDB-VENCER'],
      tipo: 'CDB-VENCER',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, seu título vence em {{data}}. Código: {{codigoBarras}}',
    },
    {
      nome: 'Cobrança em atraso',
      codigo: CAMPAIGN_MAPPING['ATRCDB-COBRANCA'],
      tipo: 'ATRCDB-COBRANCA',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, há pendência vencida em {{data}} no contrato {{numeroContrato}}.',
    },
    {
      nome: 'Parcela em atraso',
      codigo: CAMPAIGN_MAPPING['ATRCDB-PARCELA'],
      tipo: 'ATRCDB-PARCELA',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, há parcela pendente no contrato {{numeroContrato}}.',
    },
    {
      nome: 'Manutenção do Contrato',
      codigo: CAMPAIGN_MAPPING['CONTRATO-MANUTENCAO'],
      tipo: 'CONTRATO-MANUTENCAO',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, há manutenção pendente no contrato {{numeroContrato}}.',
    },
    {
      nome: 'Suspensão',
      codigo: CAMPAIGN_MAPPING.SUS,
      tipo: 'SUS',
      ativa: true,
      template:
        'Olá {{nomeCliente}}, identificamos suspensão vinculada ao contrato {{numeroContrato}}.',
    },
  ];

  try {
    for (const campanha of campanhasPadrao) {
      const { rows } = await db.query(
        'SELECT * FROM campanhas WHERE codigo = $1',
        [campanha.codigo]
      );

      if (rows.length === 0) {
        await db.query(
          `INSERT INTO campanhas
            (nome, codigo, provider, template_mensagem, tipo, ativa)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            campanha.nome,
            campanha.codigo,
            process.env.MESSAGING_PROVIDER || 'zenvia',
            campanha.template,
            campanha.tipo,
            campanha.ativa,
          ]
        );
        console.log(`✅ Campanha "${campanha.nome}" criada com sucesso`);
      } else {
        await db.query(
          `UPDATE campanhas
           SET codigo = COALESCE(codigo, $1),
               provider = COALESCE(provider, $2),
               template_mensagem = COALESCE(template_mensagem, $3),
               updated_at = NOW()
           WHERE id = $4`,
          [
            campanha.codigo,
            process.env.MESSAGING_PROVIDER || 'zenvia',
            campanha.template,
            rows[0].id,
          ]
        );
        console.log(`ℹ️ Campanha "${campanha.nome}" já existe`);
      }
    }

    console.log('✅ Verificação de campanhas padrão concluída');
    return true;
  } catch (error) {
    console.error('❌ Erro ao verificar campanhas padrão:', error.message);
    return false;
  }
}

/**
 * Registra os resultados da sincronização no banco
 */
async function registrarSincronizacao(tipo, resultados, duracao) {
  try {
    await db.query(
      `INSERT INTO sincronizacoes 
       (tipo, importados, atualizados, ignorados, total, duracao_segundos) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        tipo,
        resultados.importados,
        resultados.atualizados,
        resultados.ignorados,
        resultados.total,
        duracao,
      ]
    );
    console.log(
      `✅ Resultados da sincronização de ${tipo} registrados no banco`
    );
  } catch (error) {
    console.error('❌ Erro ao registrar sincronização:', error.message);
  }
}

/**
 * Sincroniza aniversários das tabelas de origem para o banco operacional
 */
async function sincronizarAniversarios(specificDate = null) {
  console.log('🔄 Sincronizando aniversários...');
  const start = Date.now();

  try {
    // Construir a consulta sem limites
    let query = `
      SELECT 
        numero_contrato, 
        contratante,
        contratante AS nome_cliente,
        celular,
        EXTRACT(DAY FROM nascimento)::INTEGER AS dia,
        EXTRACT(MONTH FROM nascimento)::INTEGER AS mes,
        nascimento AS data_aniversario,
        tipo
      FROM 
        fonte_aniversarios
      WHERE 
        nascimento IS NOT NULL 
        AND celular IS NOT NULL
    `;

    const queryParams = [];

    // Adicionar filtro de data específica se fornecida
    if (specificDate) {
      queryParams.push(specificDate);
      query += ` AND TO_CHAR(nascimento, 'MM-DD') = TO_CHAR($${queryParams.length}::date, 'MM-DD')`;
    }

    const { rows } = await db.query(query, queryParams);
    console.log(`📊 Encontrados ${rows.length} aniversários para sincronizar`);

    // Função para processar cada aniversário
    const processarAniversario = async (row) => {
      // Verificar se o celular é válido
      let celular = formatarTelefone(row.celular);
      if (!celular) return 'ignorado';

      // Determinar a campanha correta
      const campanhaId = CAMPAIGN_MAPPING['ANI']; // Sempre usa o ID de aniversário

      // Verificar se o aniversário já existe no banco de destino
      const resultExistente = await db.query(
        'SELECT id, status FROM aniversarios WHERE numero_contrato = $1 AND dia = $2 AND mes = $3',
        [row.numero_contrato, row.dia, row.mes]
      );

      if (resultExistente.rows.length > 0) {
        // Se já foi enviado e não estamos forçando atualização, pular
        if (
          resultExistente.rows[0].status === 'enviado' &&
          !CONFIG.forceUpdate
        ) {
          debug(
            `Aniversário já enviado: ${row.nome_cliente} (${row.numero_contrato})`
          );
          return 'ignorado';
        }

        // Atualizar registro existente
        await db.query(
          `
          UPDATE aniversarios 
          SET contratante = $1, 
              nome_cliente = $2, 
              celular = $3, 
              campanha_id = $4,
              status = 'pendente',
              updated_at = NOW()
          WHERE id = $5
        `,
          [
            row.contratante,
            row.nome_cliente,
            celular,
            campanhaId,
            resultExistente.rows[0].id,
          ]
        );
        return 'atualizado';
      } else {
        // Inserir novo registro
        await db.query(
          `
          INSERT INTO aniversarios (
            numero_contrato, contratante, nome_cliente, celular, 
            dia, mes, data_aniversario, campanha_id, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `,
          [
            row.numero_contrato,
            row.contratante,
            row.nome_cliente,
            celular,
            row.dia,
            row.mes,
            row.data_aniversario,
            campanhaId,
            'pendente',
          ]
        );
        return 'importado';
      }
    };

    // Processar todos os aniversários em lotes
    const resultados = await processarEmLotes(rows, processarAniversario);
    const duracao = ((Date.now() - start) / 1000).toFixed(1);

    // Registrar resultados
    await registrarSincronizacao(
      'aniversarios',
      {
        ...resultados,
        total: rows.length,
      },
      duracao
    );

    console.log(`✅ Sincronização concluída em ${duracao}s`);
    console.log(
      `📊 Estatísticas: ${resultados.importados} importados, ${resultados.atualizados} atualizados, ${resultados.ignorados} ignorados`
    );

    return {
      importados: resultados.importados,
      atualizados: resultados.atualizados,
      ignorados: resultados.ignorados,
      total: rows.length,
      duracao,
    };
  } catch (error) {
    console.error(`❌ Erro ao sincronizar aniversários:`, error);
    return {
      erro: error.message,
      importados: 0,
      atualizados: 0,
      ignorados: 0,
      total: 0,
    };
  }
}

/**
 * Sincroniza lembretes das tabelas de origem para o banco operacional
 */
async function sincronizarLembretes(specificDate = null) {
  console.log('🔄 Sincronizando lembretes...');
  const start = Date.now();

  try {
    // Construir a consulta sem limites
    let query = `
      SELECT 
        numero_contrato,
        contratante,
        celular,
        tipo_mensalidade,
        vencimento,
        linha_digitavel,
        tipo,
        COALESCE(valor_titulo, 0) AS valor_titulo,
        COALESCE(nome_pacote, '') AS nome_pacote
      FROM 
        fonte_lembretes
      WHERE
        celular IS NOT NULL
    `;

    const queryParams = [];

    // Adicionar filtro de data específica se fornecida
    if (specificDate) {
      queryParams.push(specificDate);
      query += ` AND vencimento = $${queryParams.length}::date`;
    }

    const { rows } = await db.query(query, queryParams);
    console.log(`📊 Encontrados ${rows.length} lembretes para sincronizar`);

    // Função para processar cada lembrete
    const processarLembrete = async (row) => {
      // Verificar se o celular é válido
      let celular = formatarTelefone(row.celular);
      if (!celular) return 'ignorado';

      // Determinar a campanha correta
      const campanhaId = determinarCampanhaPorTipo(
        row.tipo_mensalidade,
        row.tipo
      );
      if (!campanhaId) return 'ignorado';

      // Verificar se o lembrete já existe no banco de destino
      const resultExistente = await db.query(
        'SELECT id, status FROM lembretes WHERE numero_contrato = $1 AND vencimento = $2',
        [row.numero_contrato, row.vencimento]
      );

      if (resultExistente.rows.length > 0) {
        // Se já foi enviado e não estamos forçando atualização, pular
        if (
          resultExistente.rows[0].status === 'enviado' &&
          !CONFIG.forceUpdate
        ) {
          debug(
            `Lembrete já enviado: ${row.contratante} (${row.numero_contrato})`
          );
          return 'ignorado';
        }

        // Atualizar registro existente
        await db.query(
          `
          UPDATE lembretes 
          SET contratante = $1,
              celular = $2,
              tipo = $3,
              linha_digitavel = $4,
              tipo_mensalidade = $5,
              valor_titulo = $6,
              nome_pacote = $7,
              campanha_id = $8,
              status = 'pendente',
              updated_at = NOW()
          WHERE id = $9
        `,
          [
            row.contratante,
            celular,
            row.tipo,
            row.linha_digitavel,
            row.tipo_mensalidade,
            row.valor_titulo,
            row.nome_pacote,
            campanhaId,
            resultExistente.rows[0].id,
          ]
        );
        return 'atualizado';
      } else {
        // Inserir novo registro
        await db.query(
          `
          INSERT INTO lembretes (
            numero_contrato, contratante, celular, tipo,
            vencimento, linha_digitavel, tipo_mensalidade,
            valor_titulo, nome_pacote, campanha_id, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `,
          [
            row.numero_contrato,
            row.contratante,
            celular,
            row.tipo,
            row.vencimento,
            row.linha_digitavel,
            row.tipo_mensalidade,
            row.valor_titulo,
            row.nome_pacote,
            campanhaId,
            'pendente',
          ]
        );
        return 'importado';
      }
    };

    // Processar todos os lembretes em lotes
    const resultados = await processarEmLotes(rows, processarLembrete);
    const duracao = ((Date.now() - start) / 1000).toFixed(1);

    // Registrar resultados
    await registrarSincronizacao(
      'lembretes',
      {
        ...resultados,
        total: rows.length,
      },
      duracao
    );

    console.log(`✅ Sincronização concluída em ${duracao}s`);
    console.log(
      `📊 Estatísticas: ${resultados.importados} importados, ${resultados.atualizados} atualizados, ${resultados.ignorados} ignorados`
    );

    return {
      importados: resultados.importados,
      atualizados: resultados.atualizados,
      ignorados: resultados.ignorados,
      total: rows.length,
      duracao,
    };
  } catch (error) {
    console.error(`❌ Erro ao sincronizar lembretes:`, error);
    return {
      erro: error.message,
      importados: 0,
      atualizados: 0,
      ignorados: 0,
      total: 0,
    };
  }
}

/**
 * Sincroniza atrasos das tabelas de origem para o banco operacional
 */
async function sincronizarAtrasos(specificDate = null) {
  console.log('🔄 Sincronizando atrasos...');
  const start = Date.now();

  try {
    // Construir a consulta sem limites
    let query = `
      SELECT 
        numero_contrato,
        contratante,
        celular,
        tipo_mensalidade,
        vencimento,
        linha_digitavel,
        tipo,
        COALESCE(valor_titulo, 0) AS valor_titulo,
        COALESCE(nome_pacote, '') AS nome_pacote
      FROM 
        fonte_atrasos
      WHERE
        celular IS NOT NULL
    `;

    const queryParams = [];

    // Adicionar filtro de data específica se fornecida
    if (specificDate) {
      queryParams.push(specificDate);
      query += ` AND vencimento = $${queryParams.length}::date`;
    }

    const { rows } = await db.query(query, queryParams);
    console.log(`📊 Encontrados ${rows.length} atrasos para sincronizar`);

    // Função para processar cada atraso
    const processarAtraso = async (row) => {
      // Verificar se o celular é válido
      let celular = formatarTelefone(row.celular);
      if (!celular) return 'ignorado';

      // Determinar a campanha correta
      const campanhaId = determinarCampanhaPorTipo(
        row.tipo_mensalidade,
        row.tipo
      );
      if (!campanhaId) return 'ignorado';

      // Verificar se o atraso já existe no banco de destino
      const resultExistente = await db.query(
        'SELECT id, status FROM atrasos WHERE numero_contrato = $1 AND vencimento = $2',
        [row.numero_contrato, row.vencimento]
      );

      if (resultExistente.rows.length > 0) {
        // Se já foi enviado e não estamos forçando atualização, pular
        if (
          resultExistente.rows[0].status === 'enviado' &&
          !CONFIG.forceUpdate
        ) {
          debug(
            `Atraso já enviado: ${row.contratante} (${row.numero_contrato})`
          );
          return 'ignorado';
        }

        // Atualizar registro existente
        await db.query(
          `
          UPDATE atrasos 
          SET contratante = $1,
              celular = $2,
              tipo = $3,
              linha_digitavel = $4,
              tipo_mensalidade = $5,
              valor_titulo = $6,
              nome_pacote = $7,
              campanha_id = $8,
              status = 'pendente',
              updated_at = NOW()
          WHERE id = $9
        `,
          [
            row.contratante,
            celular,
            row.tipo,
            row.linha_digitavel,
            row.tipo_mensalidade,
            row.valor_titulo,
            row.nome_pacote,
            campanhaId,
            resultExistente.rows[0].id,
          ]
        );
        return 'atualizado';
      } else {
        // Inserir novo registro
        await db.query(
          `
          INSERT INTO atrasos (
            numero_contrato, contratante, celular, tipo,
            vencimento, linha_digitavel, tipo_mensalidade,
            valor_titulo, nome_pacote, campanha_id, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `,
          [
            row.numero_contrato,
            row.contratante,
            celular,
            row.tipo,
            row.vencimento,
            row.linha_digitavel,
            row.tipo_mensalidade,
            row.valor_titulo,
            row.nome_pacote,
            campanhaId,
            'pendente',
          ]
        );
        return 'importado';
      }
    };

    // Processar todos os atrasos em lotes
    const resultados = await processarEmLotes(rows, processarAtraso);
    const duracao = ((Date.now() - start) / 1000).toFixed(1);

    // Registrar resultados
    await registrarSincronizacao(
      'atrasos',
      {
        ...resultados,
        total: rows.length,
      },
      duracao
    );

    console.log(`✅ Sincronização concluída em ${duracao}s`);
    console.log(
      `📊 Estatísticas: ${resultados.importados} importados, ${resultados.atualizados} atualizados, ${resultados.ignorados} ignorados`
    );

    return {
      importados: resultados.importados,
      atualizados: resultados.atualizados,
      ignorados: resultados.ignorados,
      total: rows.length,
      duracao,
    };
  } catch (error) {
    console.error(`❌ Erro ao sincronizar atrasos:`, error);
    return {
      erro: error.message,
      importados: 0,
      atualizados: 0,
      ignorados: 0,
      total: 0,
    };
  }
}

/**
 * Sincroniza suspensos das tabelas de origem para o banco operacional
 */
async function sincronizarSuspensos(specificDate = null) {
  console.log('🔄 Sincronizando suspensos...');
  const start = Date.now();

  try {
    // Construir a consulta sem limites
    let query = `
      SELECT 
        numero_contrato,
        contratante,
        celular,
        tipo,
        data_suspensao
      FROM 
        fonte_suspensos
      WHERE
        celular IS NOT NULL
    `;

    const queryParams = [];

    // Adicionar filtro de data específica se fornecida
    if (specificDate) {
      queryParams.push(specificDate);
      query += ` AND data_suspensao = $${queryParams.length}::date`;
    }

    const { rows } = await db.query(query, queryParams);
    console.log(`📊 Encontrados ${rows.length} suspensos para sincronizar`);

    // Função para processar cada suspenso
    const processarSuspenso = async (row) => {
      // Verificar se o celular é válido
      let celular = formatarTelefone(row.celular);
      if (!celular) return 'ignorado';

      // Determinar a campanha correta
      const campanhaId = CAMPAIGN_MAPPING['SUS']; // Sempre usa o ID de suspensão

      // Verificar se o suspenso já existe no banco de destino
      const resultExistente = await db.query(
        'SELECT id, status FROM suspensos WHERE numero_contrato = $1 AND data_suspensao = $2',
        [row.numero_contrato, row.data_suspensao]
      );

      if (resultExistente.rows.length > 0) {
        // Se já foi enviado e não estamos forçando atualização, pular
        if (
          resultExistente.rows[0].status === 'enviado' &&
          !CONFIG.forceUpdate
        ) {
          debug(
            `Suspenso já enviado: ${row.contratante} (${row.numero_contrato})`
          );
          return 'ignorado';
        }

        // Atualizar registro existente
        await db.query(
          `
          UPDATE suspensos 
          SET contratante = $1,
              celular = $2,
              tipo = $3,
              campanha_id = $4,
              status = 'pendente',
              updated_at = NOW()
          WHERE id = $5
        `,
          [
            row.contratante,
            celular,
            row.tipo,
            campanhaId,
            resultExistente.rows[0].id,
          ]
        );
        return 'atualizado';
      } else {
        // Inserir novo registro
        await db.query(
          `
          INSERT INTO suspensos (
            numero_contrato, contratante, celular, tipo,
            data_suspensao, campanha_id, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
          [
            row.numero_contrato,
            row.contratante,
            celular,
            row.tipo,
            row.data_suspensao,
            campanhaId,
            'pendente',
          ]
        );
        return 'importado';
      }
    };

    // Processar todos os suspensos em lotes
    const resultados = await processarEmLotes(rows, processarSuspenso);
    const duracao = ((Date.now() - start) / 1000).toFixed(1);

    // Registrar resultados
    await registrarSincronizacao(
      'suspensos',
      {
        ...resultados,
        total: rows.length,
      },
      duracao
    );

    console.log(`✅ Sincronização concluída em ${duracao}s`);
    console.log(
      `📊 Estatísticas: ${resultados.importados} importados, ${resultados.atualizados} atualizados, ${resultados.ignorados} ignorados`
    );

    return {
      importados: resultados.importados,
      atualizados: resultados.atualizados,
      ignorados: resultados.ignorados,
      total: rows.length,
      duracao,
    };
  } catch (error) {
    console.error(`❌ Erro ao sincronizar suspensos:`, error);
    return {
      erro: error.message,
      importados: 0,
      atualizados: 0,
      ignorados: 0,
      total: 0,
    };
  }
}

/**
 * Sincroniza todos os tipos de dados em sequência
 * @param {string} specificDate Data específica para filtrar registros (opcional)
 */
async function sincronizarTodos(specificDate = null) {
  console.log('🚀 Iniciando sincronização completa de dados');
  const start = Date.now();

  try {
    // Verificar estrutura do banco de destino
    await verificarEstruturaBanco();

    // Executar sincronizações
    const resultados = {};
    resultados.aniversarios = await sincronizarAniversarios(specificDate);
    resultados.lembretes = await sincronizarLembretes(specificDate);
    resultados.atrasos = await sincronizarAtrasos(specificDate);
    resultados.suspensos = await sincronizarSuspensos(specificDate);

    // Calcular totais
    let totalImportados = 0;
    let totalAtualizados = 0;
    let totalIgnorados = 0;
    let totalGeral = 0;

    for (const result of Object.values(resultados)) {
      totalImportados += result.importados || 0;
      totalAtualizados += result.atualizados || 0;
      totalIgnorados += result.ignorados || 0;
      totalGeral += result.total || 0;
    }

    const duracao = ((Date.now() - start) / 1000).toFixed(1);

    console.log('\n📊 RESUMO DA SINCRONIZAÇÃO');
    console.log('====================================');
    console.log(`📌 TOTAL GERAL:`);
    console.log(`   Importados: ${totalImportados}`);
    console.log(`   Atualizados: ${totalAtualizados}`);
    console.log(`   Ignorados: ${totalIgnorados}`);
    console.log(`   Total geral: ${totalGeral}`);
    console.log('====================================');
    console.log(`✅ Sincronização completa finalizada em ${duracao}s`);

    // Gerar log de execução
    const logDir = path.join(__dirname, '../../logs');
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    const logFile = path.join(
      logDir,
      `sincronizacao_${new Date().toISOString().split('T')[0]}.log`
    );

    const logContent = `
SINCRONIZAÇÃO ${new Date().toISOString()}
====================================
ANIVERSÁRIOS: Importados=${resultados.aniversarios.importados}, Atualizados=${
      resultados.aniversarios.atualizados
    }, Ignorados=${resultados.aniversarios.ignorados}, Total=${
      resultados.aniversarios.total
    }
LEMBRETES: Importados=${resultados.lembretes.importados}, Atualizados=${
      resultados.lembretes.atualizados
    }, Ignorados=${resultados.lembretes.ignorados}, Total=${
      resultados.lembretes.total
    }
ATRASOS: Importados=${resultados.atrasos.importados}, Atualizados=${
      resultados.atrasos.atualizados
    }, Ignorados=${resultados.atrasos.ignorados}, Total=${
      resultados.atrasos.total
    }
SUSPENSOS: Importados=${resultados.suspensos.importados}, Atualizados=${
      resultados.suspensos.atualizados
    }, Ignorados=${resultados.suspensos.ignorados}, Total=${
      resultados.suspensos.total
    }
====================================
TOTAL: Importados=${totalImportados}, Atualizados=${totalAtualizados}, Ignorados=${totalIgnorados}, Total=${totalGeral}
Tempo de execução: ${duracao}s
====================================
`;

    fs.appendFileSync(logFile, logContent);
    console.log(`📝 Log salvo em: ${logFile}`);

    return {
      resultados,
      totais: {
        importados: totalImportados,
        atualizados: totalAtualizados,
        ignorados: totalIgnorados,
        total: totalGeral,
      },
      duracao,
    };
  } catch (error) {
    console.error(`❌ Erro durante a sincronização: ${error.message}`);
    return { erro: error.message };
  }
}

async function sincronizarCampanha(tipo, specificDate = null) {
  const handlers = {
    ANI: sincronizarAniversarios,
    CDB: sincronizarLembretes,
    ATRCDB: sincronizarAtrasos,
    SUS: sincronizarSuspensos,
  };
  const handler = handlers[String(tipo || '').toUpperCase()];
  if (!handler) {
    throw new Error(`Tipo de campanha inválido: ${tipo}`);
  }

  return handler(specificDate);
}

module.exports = {
  sincronizarAniversarios,
  sincronizarLembretes,
  sincronizarAtrasos,
  sincronizarSuspensos,
  sincronizarTodos,
  sincronizarCampanha,
  verificarEstruturaBanco,
  verificarCampanhasPadrao,
};
