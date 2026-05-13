# Configuração de mensageria

O sistema usa uma camada genérica de mensageria. A campanha define o provedor, o template externo e o texto base; o disparo usa sempre o mesmo contrato interno.

## Banco de dados

Use um único PostgreSQL via `DATABASE_URL`.

Tabela principal:

```sql
CREATE TABLE IF NOT EXISTS campanhas (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  codigo VARCHAR(80) UNIQUE,
  provider VARCHAR(50) DEFAULT 'zenvia',
  template_id VARCHAR(255),
  template_mensagem TEXT,
  canal VARCHAR(30) DEFAULT 'whatsapp',
  tipo VARCHAR(50) NOT NULL,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

Campos:

- `codigo`: código interno da campanha, sem relação com fornecedor.
- `provider`: `zenvia`, `blip` ou `totalvoice`.
- `template_id`: identificador do template no fornecedor, quando aplicável.
- `template_mensagem`: fallback textual com tokens `{{nomeCliente}}`, `{{data}}`, `{{codigoBarras}}`, `{{numeroContrato}}`.
- `canal`: `whatsapp`, `sms` ou outro canal suportado pelo provedor.

Exemplo:

```sql
UPDATE campanhas
SET provider = 'zenvia',
    template_id = 'template_aprovado_no_provedor',
    template_mensagem = 'Olá {{nomeCliente}}, seu vencimento é {{data}}.'
WHERE codigo = 'CDB_VENCER_CONTRATO';
```

## Zenvia

Variáveis:

```env
MESSAGING_PROVIDER=zenvia
ZENVIA_API_TOKEN=
ZENVIA_FROM=
ZENVIA_BASE_URL=https://api.zenvia.com/v2
```

Uso:

- Configure `provider = 'zenvia'`.
- Informe `template_id` se for usar template aprovado.
- Use `template_mensagem` como fallback para mensagens de texto.
- Referência: https://www.zenvia.com/devs/

## Blip

Variáveis:

```env
MESSAGING_PROVIDER=blip
BLIP_CONTRACT_ID=
BLIP_AUTH_KEY=
```

Uso:

- Configure `provider = 'blip'`.
- O envio usa o endpoint HTTP do contrato Blip.
- Para WhatsApp ativo, mantenha templates aprovados e salve o identificador em `template_id`.
- Referência: https://docs.blip.ai/

## TotalVoice

Variáveis:

```env
MESSAGING_PROVIDER=totalvoice
TOTALVOICE_ACCESS_TOKEN=
TOTALVOICE_BASE_URL=https://voice-api.zenvia.com
```

Uso:

- Configure `provider = 'totalvoice'`.
- O canal atual usa SMS via API de voz/SMS.
- `template_mensagem` é renderizado antes do envio.
- Referência: https://totalvoice.github.io/totalvoice-docs/

## Tokens disponíveis

Os tokens são montados a partir dos registros de clientes:

- `{{nomeCliente}}`
- `{{contratante}}`
- `{{data}}`
- `{{vencimento}}`
- `{{codigoBarras}}`
- `{{linha_digitavel}}`
- `{{numeroContrato}}`
- `{{numero_contrato}}`
- `{{tipoMensalidade}}`
- `{{tipoDocumento}}`

## Webhooks de entrega/leitura

Configure no provedor a URL:

```text
POST https://seu-dominio.com/api/webhooks/{provider}
```

Exemplos:

- `POST /api/webhooks/zenvia`
- `POST /api/webhooks/blip`
- `POST /api/webhooks/totalvoice`

Se `WEBHOOK_SECRET` estiver configurado, envie o segredo em um destes formatos:

```http
Authorization: Bearer seu-segredo
```

ou:

```http
x-webhook-secret: seu-segredo
```

O backend registra o payload sanitizado em `provider_webhook_events` e atualiza `logs_envios.delivery_status`, `delivered_at` e `read_at` quando o payload trouxer `dispatchid`, `dispatchId`, `messageId`, `traceid` ou `traceId`.

## Observações

- Templates de WhatsApp precisam ser aprovados pelo provedor/Meta antes do disparo ativo.
- Evite gravar tokens ou chaves no banco; use `.env`.
- Para trocar de provedor por campanha, atualize `campanhas.provider`.
- Para trocar globalmente, altere `MESSAGING_PROVIDER`.
- Logs sanitizam boleto, linha digitável e códigos longos antes de gravar histórico.
