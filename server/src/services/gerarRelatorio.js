// src/services/gerarRelatorio.js
require('dotenv').config();
const db = require('../database/database');
const { formatarData } = require('../utils/utils');
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const logger = require('../config/logger');

/**
 * Gera relatório em XLSX de qualquer tabela de mensagens do banco
 * @param {'aniversarios'|'lembretes'|'atrasos'|'suspensos'|'logs_envios'} tabela
 * @param {Object} filtro Filtro para SELECT (ex: {status: 'enviado', campanha_id: '...'})
 * @param {Object} opcoes Opções adicionais { salvarArquivo: boolean, caminhoArquivo: string }
 * @returns {Object} { buffer: Buffer, nomeArquivo: string, caminho?: string }
 */
async function gerarRelatorio(
  tabela = 'logs_envios',
  filtro = {},
  opcoes = { salvarArquivo: false, caminhoArquivo: null }
) {
  logger.debug(`Iniciando geração de relatório: ${tabela}`);

  try {
    let where = [];
    let values = [];
    let idx = 1;

    // Suporte para filtros por data (_gte, _lt)
    for (const [k, v] of Object.entries(filtro)) {
      if (k.endsWith('_gte')) {
        where.push(`${k.replace('_gte', '')} >= $${idx++}`);
        values.push(v);
      } else if (k.endsWith('_lt')) {
        where.push(`${k.replace('_lt', '')} < $${idx++}`);
        values.push(v);
      } else {
        where.push(`${k} = $${idx++}`);
        values.push(v);
      }
    }

    const whereStr = where.length ? `WHERE ${where.join(' AND ')}` : '';

    // --- AJUSTE PRINCIPAL: pegar só a última linha de cada envio por dispatchid + numero
    const query = `
      SELECT DISTINCT ON (dispatchid, numero)
        id, campanhaid, campanhanome, numero, contratante, mensagem, status, dispatchid, traceid, response, created_at, updated_at, erro_tecnico, contexto, numero_contrato
      FROM ${tabela}
      ${whereStr}
      ORDER BY dispatchid, numero, created_at DESC
    `;

    const { rows } = await db.query(query, values);

    logger.debug(`Registros encontrados para relatório: ${rows.length}`);

    if (!rows.length) {
      logger.warn(
        `[RELATÓRIO] Nenhum registro encontrado para o filtro fornecido.`
      );
      return null;
    }

    // Formatar datas e outros campos
    const dadosFormatados = rows.map((reg) => {
      const out = { ...reg };
      if (out.data_envio) out.data_envio = formatarData(out.data_envio);
      if (out.created_at) out.created_at = formatarData(out.created_at);
      if (out.updated_at) out.updated_at = formatarData(out.updated_at);
      if (out.vencimento) out.vencimento = formatarData(out.vencimento);
      if (out.data_suspensao)
        out.data_suspensao = formatarData(out.data_suspensao);
      if (out.data_aniversario)
        out.data_aniversario = formatarData(out.data_aniversario);
      if (out.response && typeof out.response === 'object') {
        out.response = JSON.stringify(out.response);
      }
      return out;
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(tabela);
    const columns = Object.keys(dadosFormatados[0]).map((key) => ({
      header: key,
      key,
      width: Math.max(14, key.length + 2),
    }));
    worksheet.columns = columns;
    worksheet.addRows(dadosFormatados);

    // Definir nome do arquivo
    const dataFormatada = new Date()
      .toISOString()
      .replace(/:/g, '-')
      .slice(0, 10);
    const nomeArquivo = `${tabela}_relatorio_${dataFormatada}.xlsx`;

    // Gerar buffer do Excel
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

    // Salvar arquivo apenas se solicitado (para testes ou dev)
    if (opcoes.salvarArquivo) {
      let arquivoFinal;
      if (opcoes.caminhoArquivo) {
        arquivoFinal = opcoes.caminhoArquivo;
      } else {
        const relatoriosDir = path.resolve(__dirname, '../../relatorios');
        arquivoFinal = path.join(relatoriosDir, nomeArquivo);
      }

      // Garantir pasta
      const pasta = path.dirname(arquivoFinal);
      if (!fs.existsSync(pasta)) {
        fs.mkdirSync(pasta, { recursive: true });
      }

      // Salvar arquivo
      fs.writeFileSync(arquivoFinal, buffer);
      logger.info(`Relatório gerado e salvo: ${arquivoFinal}`);

      return {
        buffer,
        nomeArquivo,
        caminho: arquivoFinal
      };
    }

    // Retornar apenas buffer (sem salvar em disco)
    logger.info(`Relatório gerado em memória: ${nomeArquivo}`);
    return {
      buffer,
      nomeArquivo
    };
  } catch (error) {
    logger.error(`Erro ao gerar relatório: ${error.message}`);
    throw error;
  }
}

module.exports = {
  gerarRelatorio,
};
