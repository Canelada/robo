const { formatarData, formatarTelefone, substituirDatasNoTexto } = require('../utils/utils');

function montarTokensCampanha(doc = {}) {
  const nomeCliente = doc.contratante || doc.nome_cliente || doc.nomeCliente || 'Cliente';
  const vencimento = doc.vencimento || doc.data_suspensao || doc.data_aniversario || doc.data;
  const data = vencimento ? formatarData(vencimento) : undefined;

  const tokens = {
    fullNumber: formatarTelefone(doc.celular || doc.numero),
    celular: formatarTelefone(doc.celular || doc.numero),
    contratante: nomeCliente,
    nomeCliente,
    data,
    vencimento: data,
    linha_digitavel: doc.linha_digitavel || doc.codigoBarras,
    codigoBarras: doc.linha_digitavel || doc.codigoBarras,
    numero_contrato: doc.numero_contrato || doc.numeroContrato,
    numeroContrato: doc.numero_contrato || doc.numeroContrato,
    tipoMensalidade: doc.tipo_mensalidade,
    tipoDocumento: doc.tipo,
  };

  if (doc.mensagem) {
    tokens.mensagem = substituirDatasNoTexto(doc.mensagem);
  }

  return tokens;
}

function montarTokensPorCampanhaId(_campanhaId, doc) {
  return montarTokensCampanha(doc);
}

function montarMensagemCampanha(template, tokens) {
  if (!template) return null;

  let mensagem = template;
  Object.entries(tokens || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      mensagem = mensagem.replace(
        new RegExp(`{{\\s*${key}\\s*}}`, 'g'),
        String(value)
      );
    }
  });

  return substituirDatasNoTexto(mensagem);
}

module.exports = {
  montarTokensCampanha,
  montarTokensPorCampanhaId,
  montarMensagemCampanha,
};
