# Arquitetura

## Componentes

```text
client/Next.js
  |
  | HTTP REST
  v
server/Express
  |
  | pg
  v
PostgreSQL único
```

## Backend

- `server.js`: configura middlewares e registra rotas.
- `routes/`: contratos HTTP.
- `controller/`: orquestração de requests.
- `services/`: regras de negócio, mensageria, fila, webhooks e sincronização.
- `database/`: conexão PostgreSQL, migrations e validação de schema.
- `jobs/`: scheduler e scripts operacionais.
- `utils/`: helpers compartilhados.

## Banco

O sistema usa um único PostgreSQL configurado por `DATABASE_URL`.

Tabelas principais:

- `campanhas`
- `aniversarios`
- `lembretes`
- `atrasos`
- `suspensos`
- `logs_envios`
- `dispatch_jobs`
- `provider_webhook_events`
- `fonte_aniversarios`
- `fonte_lembretes`
- `fonte_atrasos`
- `fonte_suspensos`
- `sincronizacoes`

## Fluxo de Sincronização

```text
POST /api/sync/sincronizar-todos
  -> sincronizacaoService
  -> lê fonte_*
  -> grava/atualiza tabelas operacionais
  -> registra sincronizacoes
```

## Fluxo de Disparo

```text
POST /api/robot/disparar-todos
  -> robotController valida ROBOT_AUTH_KEY
  -> dispatchQueueService.enqueueDispatch()
  -> INSERT dispatch_jobs(status='queued')
  -> resposta 202

scheduler a cada minuto
  -> dispatchQueueService.processNextDispatchJob()
  -> claimNextJob()
  -> envioService.dispararTodas()
  -> messagingService envia pelo provider da campanha
  -> logService registra logs_envios
  -> dispatch_jobs vira done/retry/failed
```

## Fluxo de Webhook

```text
POST /api/webhooks/:provider
  -> valida WEBHOOK_SECRET se configurado
  -> webhookService.normalizeWebhookEvent()
  -> INSERT provider_webhook_events
  -> UPDATE logs_envios por dispatchid ou traceid
```

## Frontend

Rotas:

- `/`
- `/dashboard`
- `/campanhas`
- `/admin`

Telas administrativas:

- templates e provedores por campanha;
- fila de disparos;
- controle do robô;
- logs.

## Segurança

- `ROBOT_AUTH_KEY` protege disparos e sincronização via controller do robô.
- `WEBHOOK_SECRET` protege webhooks quando configurado.
- Logs sanitizam linha digitável, boleto e códigos longos.
- Credenciais ficam em `.env`.

## Limites Atuais

- Não há autenticação de usuário no frontend.
- Não há subscriptions de webhooks para terceiros.
- Não há dead-letter queue.
- Não há testes automatizados.
