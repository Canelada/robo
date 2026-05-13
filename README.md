# ROBO

Sistema de automação para sincronizar dados de cobrança/relacionamento em PostgreSQL, disparar mensagens por provedores configuráveis e acompanhar campanhas em um dashboard Next.js.

## Visão Geral

- Backend Node.js/Express em `server`.
- Frontend Next.js em `client`.
- Banco único PostgreSQL via `DATABASE_URL`.
- Schema oficial em `server/src/database/schema.sql`.
- Mensageria genérica por campanha: `zenvia`, `blip` e `totalvoice`.
- Disparos processados em fila PostgreSQL pela tabela `dispatch_jobs`.
- Webhooks de entrega/leitura recebidos em endpoint genérico por provedor.
- Painel administrativo para campanhas, templates, provedores, fila e logs.

## Estrutura

```text
server/
  server.js
  src/config/                 # logger e configuração não-banco
  src/controller/             # controllers HTTP
  src/database/               # conexão única, schema, seed inicial e validação
  src/jobs/                   # scheduler e scripts operacionais
  src/routes/                 # rotas Express
  src/services/               # regras de negócio e integrações
  src/utils/                  # helpers compartilhados

client/
  src/app/                    # rotas Next.js
  src/components/             # componentes administrativos/dashboard
  src/services/               # clientes HTTP tipados
```

## Requisitos

- Node.js compatível com Next 16.
- PostgreSQL acessível pela aplicação.
- Credenciais do provedor de mensagem escolhido.
- SMTP somente se for enviar relatórios por e-mail.

## Configuração

Backend:

```bash
cd server
cp .env.example .env
npm install
npm run db:setup
npm run db:validate-sources
npm run dev
```

Frontend:

```bash
cd client
cp .env.example .env.local
npm install
npm run dev
```

Variáveis principais do backend:

```env
DATABASE_URL=postgresql://usuario:senha@localhost:5432/lc_robo
PORT=5050
FRONTEND_URL=http://localhost:3000,http://127.0.0.1:3000
ROBOT_AUTH_KEY=troque-esta-chave
WEBHOOK_SECRET=troque-esta-chave-webhook
MESSAGING_PROVIDER=zenvia
AUTH_ADMIN_EMAIL=admin@lcrobo.local
AUTH_ADMIN_PASSWORD=troque-esta-senha
```

Variável principal do frontend:

```env
NEXT_PUBLIC_API_URL=http://localhost:5050/api
```

Veja [docs/mensageria.md](docs/mensageria.md) para configurar Zenvia, Blip e TotalVoice.

## Autenticação

O acesso ao painel passa por `/login` com usuário e senha. O usuário inicial é
criado por `npm run db:setup` usando `AUTH_ADMIN_EMAIL`, `AUTH_ADMIN_PASSWORD`
e `AUTH_ADMIN_NAME`.

Google e Microsoft já têm endpoints e botões preparados. Para habilitar, defina
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`,
`MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` e `MICROSOFT_REDIRECT_URI`.

## Banco de Dados

O schema oficial fica em:

```text
server/src/database/schema.sql
```

Principais tabelas:

- `campanhas`: cadastro interno de campanhas, provider, canal e template.
- `usuarios`, `auth_sessoes`, `auth_identidades`: autenticação local e base para OAuth.
- `aniversarios`, `lembretes`, `atrasos`, `suspensos`: dados operacionais a disparar.
- `logs_envios`: histórico sanitizado de envios e status.
- `dispatch_jobs`: fila PostgreSQL dos disparos.
- `provider_webhook_events`: eventos brutos/sanitizados recebidos de provedores.
- `fonte_aniversarios`, `fonte_lembretes`, `fonte_atrasos`, `fonte_suspensos`: tabelas genéricas de origem.
- `sincronizacoes`: histórico das sincronizações.

Comandos:

```bash
cd server
npm run db:migrate
npm run db:import-data
npm run db:validate-sources
```

`npm run db:import-data` aplica o schema, cadastra as campanhas padrão e cria o
usuário administrador inicial. Dados reais devem vir das tabelas `fonte_*` ou de
uma carga própria do ambiente.

## Campanhas

Campanhas usam códigos internos, não IDs de fornecedor:

- `ANI_ANIVERSARIO`
- `CDB_COBRANCA`
- `CDB_VENCER_CONTRATO`
- `ATRCDB_COBRANCA`
- `ATRCDB_PARCELA`
- `CONTRATO_MANUTENCAO`
- `SUS_SUSPENSAO`

Cada campanha pode apontar para um provider e template externo:

```sql
UPDATE campanhas
SET provider = 'blip',
    template_id = 'template_externo',
    template_mensagem = 'Olá {{nomeCliente}}, seu vencimento é {{data}}.'
WHERE codigo = 'CDB_VENCER_CONTRATO';
```

Também é possível editar `provider`, `canal`, `template_id`, `template_mensagem` e status pela tela administrativa.

## Fluxo Operacional

1. `POST /api/sync/sincronizar-todos` importa dados das tabelas `fonte_*` para as tabelas operacionais.
2. `POST /api/robot/disparar-todos` valida o token e cria um job em `dispatch_jobs`.
3. O scheduler processa a fila a cada minuto com `processNextDispatchJob()`.
4. O envio usa o provider configurado na campanha.
5. Cada envio grava log em `logs_envios`.
6. Provedores chamam `POST /api/webhooks/:provider`.
7. O webhook registra evento em `provider_webhook_events` e atualiza `logs_envios` por `dispatchid` ou `traceid`.

## API

Sincronização:

- `POST /api/sync/sincronizar-todos`
- `POST /api/sync/sincronizar/:tipo`

Robô:

- `POST /api/robot/disparar-todos`
- `POST /api/robot/testar-dados-reais/:id?`

Campanhas:

- `GET /api/campaigns`
- `PUT /api/campaigns/:id`

Fila:

- `GET /api/dispatch-jobs`

Webhooks:

- `POST /api/webhooks/:provider`

Dashboard:

- `GET /api/dashboard/summary`
- `GET /api/dashboard/envios`
- `GET /api/dashboard/logs-envio`
- `GET /api/dashboard/messages`
- `GET /api/dashboard/status`
- `GET /api/dashboard/system-status`

## Frontend

Rotas principais:

- `/`: visão inicial.
- `/dashboard`: indicadores, mensagens e campanhas recentes.
- `/campanhas`: listagem de campanhas.
- `/admin`: templates/provedores, fila de disparos, controle do robô e logs.

Painéis administrativos disponíveis:

- edição de provider/template por campanha;
- acompanhamento da fila `queued`, `running`, `retry`, `failed`, `done`;
- sincronização manual;
- disparo enfileirado;
- teste com dados reais redirecionados;
- logs do sistema.

## Scripts

Backend:

```bash
npm run dev
npm start
npm run db:migrate
npm run db:import-data
npm run db:validate-sources
npm run test:force-all
npm run sync:full
```

Frontend:

```bash
npm run dev
npm run build
npm run lint
npx tsc --noEmit
```

## Segurança e LGPD

- `.env` não deve ser versionado.
- Ações de mutação devem usar `POST` ou `PUT`.
- SQLs novos devem usar parâmetros do `pg`.
- Tokens e credenciais ficam em ambiente, não no banco.
- Logs sanitizam boleto, linha digitável e códigos longos antes de persistir.
- `WEBHOOK_SECRET` protege o endpoint de webhook quando configurado.

## Validação Local

Comandos úteis já validados no projeto:

```bash
cd server
node --check server.js
for file in $(find src -name "*.js"); do node --check "$file" || exit 1; done

cd ../client
npm run lint
npx tsc --noEmit
npm run build
```

Observação: `npm run build` usa `next build --webpack` para evitar instabilidade do Turbopack no ambiente local atual.
