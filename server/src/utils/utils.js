/**
 * utils.js - Arquivo unificado de funções utilitárias
 * Contém funções anteriormente separadas em helpers.js e formatters.js
 */
const logger = require('../config/logger');

// Funções de formatação
/**
 * Formata uma data para o padrão brasileiro (DD/MM/YYYY)
 * @param {Date|string} data - Data a ser formatada
 * @returns {string|null} - Data formatada ou null se inválida
 */
function formatarData(data) {
  if (!data) {
    return null;
  }

  const dataObj = new Date(data);
  if (isNaN(dataObj.getTime())) {
    logger.error(`❌ Data inválida: ${data}`);
    return null;
  }

  // Retorna a data formatada no padrão brasileiro (DD/MM/YYYY)
  const dia = String(dataObj.getDate()).padStart(2, '0');
  const mes = String(dataObj.getMonth() + 1).padStart(2, '0');
  const ano = dataObj.getFullYear();

  return `${dia}/${mes}/${ano}`;
}

/**
 * Substitui datas no formato ISO (YYYY-MM-DD) em um texto para o formato brasileiro (DD/MM/YYYY)
 * @param {string} texto - Texto contendo datas
 * @returns {string} Texto com datas no formato brasileiro
 */
function substituirDatasNoTexto(texto) {
  if (!texto) return texto;

  // Substituir datas no formato YYYY-MM-DD para DD/MM/YYYY
  return texto.replace(
    /\b(\d{4})-(\d{2})-(\d{2})\b/g,
    (match, ano, mes, dia) => `${dia}/${mes}/${ano}`
  );
}

/**
 * Formata um número de telefone para o padrão internacional (55DDNNNNNNNNN)
 * @param {string} telefone - O telefone a ser formatado
 * @returns {string} - O telefone formatado no padrão internacional
 */
function formatarTelefone(telefone) {
  if (!telefone) return null;

  // Remover todos os caracteres não numéricos
  let numeroLimpo = telefone.replace(/\D/g, '');

  // Se já começar com 55 e tiver comprimento adequado (12 ou 13 dígitos), retornar como está
  if (
    numeroLimpo.startsWith('55') &&
    (numeroLimpo.length === 12 || numeroLimpo.length === 13)
  ) {
    return numeroLimpo;
  }

  // Se tiver exatamente 10 ou 11 dígitos (DDD + número), adicionar o 55
  if (numeroLimpo.length === 10 || numeroLimpo.length === 11) {
    return `55${numeroLimpo}`;
  }

  // Se começar com 0 (algo como 041...), remover o 0 e adicionar 55
  if (numeroLimpo.startsWith('0') && numeroLimpo.length >= 11) {
    return `55${numeroLimpo.substring(1)}`;
  }

  // Para números de 8 ou 9 dígitos sem DDD, assumir DDD padrão se configurado
  if (
    (numeroLimpo.length === 8 || numeroLimpo.length === 9) &&
    process.env.DDD_PADRAO
  ) {
    const dddPadrao = process.env.DDD_PADRAO;
    const formatado = `55${dddPadrao}${numeroLimpo}`;
    logger.info(
      `ℹ️ Telefone ${telefone} sem DDD - assumindo ${dddPadrao}: ${formatado}`
    );
    return formatado;
  }

  // Retorna o número original se não conseguir normalizar
  return numeroLimpo;
}

/**
 * Verifica se o telefone é válido para mensagens WhatsApp e corrige se possível
 * @param {string} telefone - O telefone a ser validado
 * @returns {object} - Resultado da validação {valido, motivo, telefoneCorrigido}
 */
function validarTelefone(telefone) {
  if (!telefone) {
    return {
      valido: false,
      motivo: 'Telefone não informado',
      telefoneCorrigido: null,
    };
  }

  // Remover todos os caracteres não numéricos
  const numeroLimpo = telefone.replace(/\D/g, '');

  // Verificar o comprimento antes da correção
  const comprimento = numeroLimpo.length;

  // Tentar corrigir o número adicionando prefixos se necessário
  let numeroCorrigido = numeroLimpo;

  // Adicionar 55 no início se não existir e tiver tamanho certo para ser um número brasileiro
  if (
    !numeroLimpo.startsWith('55') &&
    (comprimento === 10 || comprimento === 11)
  ) {
    numeroCorrigido = `55${numeroLimpo}`;
  }

  // Se começar com 0 (por exemplo, 041...), remover o 0 e adicionar 55
  if (numeroLimpo.startsWith('0') && comprimento >= 11) {
    numeroCorrigido = `55${numeroLimpo.substring(1)}`;
  }

  // Comprimento final após possíveis correções
  const comprimentoCorrigido = numeroCorrigido.length;

  // Verificar se após correção temos um número válido
  if (comprimentoCorrigido < 12 || comprimentoCorrigido > 13) {
    return {
      valido: false,
      motivo: `Formato inválido (${comprimentoCorrigido} dígitos)`,
      telefoneCorrigido: null,
    };
  }

  // Verificar se é um número válido de WhatsApp (celular)
  // Formato 55DDNNNNNNNNN
  let ddd, numero;

  if (numeroCorrigido.startsWith('55')) {
    ddd = numeroCorrigido.substring(2, 4);
    numero = numeroCorrigido.substring(4);
  } else {
    // Caso extremamente raro, mas para garantir
    ddd = numeroCorrigido.substring(0, 2);
    numero = numeroCorrigido.substring(2);
  }

  // Verifique se é um celular (começa com 9) para números brasileiros
  if (numero.length === 9 && !numero.startsWith('9')) {
    return {
      valido: false,
      motivo: 'Não é um celular (não começa com 9)',
      telefoneCorrigido: null,
    };
  }

  // Se chegou até aqui, o número é válido
  return {
    valido: true,
    motivo: null,
    telefoneCorrigido: numeroCorrigido,
  };
}

/**
 * Remove acentos e caracteres especiais de uma string
 * @param {string} texto - Texto com acentos
 * @returns {string} - Texto sem acentos
 */
function removerAcentos(texto) {
  if (!texto) {
    return texto;
  }

  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '');
}

/**
 * Normaliza um texto para comparação
 * @param {string} texto - Texto original
 * @returns {string} - Texto normalizado em lowercase, sem acentos
 */
function normalizarTexto(texto) {
  if (!texto) {
    return '';
  }

  return removerAcentos(texto.toLowerCase().trim());
}

/**
 * Função de espera/pausa
 * @param {number} ms - Tempo em milissegundos
 * @returns {Promise} - Promise que resolve após o tempo especificado
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
  formatarData,
  formatarTelefone,
  validarTelefone,
  removerAcentos,
  normalizarTexto,
  substituirDatasNoTexto,
  sleep,
};