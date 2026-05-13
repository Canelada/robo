INSERT INTO campanhas
  (nome, codigo, provider, template_mensagem, tipo, ativa)
VALUES
  (
    'Aniversário',
    'ANI_ANIVERSARIO',
    'zenvia',
    'Olá {{nomeCliente}}, feliz aniversário!',
    'ANI',
    true
  ),
  (
    'Cobrança recorrente',
    'CDB_COBRANCA',
    'zenvia',
    'Olá {{nomeCliente}}, seu título vence em {{data}}. Código: {{codigoBarras}}',
    'CDB',
    true
  ),
  (
    'Vencer 5 Dias Contrato',
    'CDB_VENCER_CONTRATO',
    'zenvia',
    'Olá {{nomeCliente}}, seu título vence em {{data}}. Código: {{codigoBarras}}',
    'CDB-VENCER',
    true
  ),
  (
    'Cobrança em atraso',
    'ATRCDB_COBRANCA',
    'zenvia',
    'Olá {{nomeCliente}}, há pendência vencida em {{data}} no contrato {{numeroContrato}}.',
    'ATRCDB-COBRANCA',
    true
  ),
  (
    'Parcela em atraso',
    'ATRCDB_PARCELA',
    'zenvia',
    'Olá {{nomeCliente}}, há parcela pendente no contrato {{numeroContrato}}.',
    'ATRCDB-PARCELA',
    true
  ),
  (
    'Manutenção do Contrato',
    'CONTRATO_MANUTENCAO',
    'zenvia',
    'Olá {{nomeCliente}}, há manutenção pendente no contrato {{numeroContrato}}.',
    'CONTRATO-MANUTENCAO',
    true
  ),
  (
    'Suspensão',
    'SUS_SUSPENSAO',
    'zenvia',
    'Olá {{nomeCliente}}, identificamos suspensão vinculada ao contrato {{numeroContrato}}.',
    'SUS',
    true
  )
ON CONFLICT (codigo) DO UPDATE
SET nome = EXCLUDED.nome,
    provider = EXCLUDED.provider,
    template_mensagem = EXCLUDED.template_mensagem,
    tipo = EXCLUDED.tipo,
    ativa = EXCLUDED.ativa,
    updated_at = NOW();
