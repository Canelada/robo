CREATE TABLE IF NOT EXISTS campanhas (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  codigo VARCHAR(80) UNIQUE NOT NULL,
  provider VARCHAR(50) DEFAULT 'zenvia',
  template_id VARCHAR(255),
  template_mensagem TEXT,
  canal VARCHAR(30) DEFAULT 'whatsapp',
  tipo VARCHAR(50) NOT NULL,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id BIGSERIAL PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  senha_hash TEXT,
  role VARCHAR(50) DEFAULT 'admin',
  ativo BOOLEAN DEFAULT true,
  ultimo_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_sessoes (
  id BIGSERIAL PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_identidades (
  id BIGSERIAL PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL,
  provider_user_id VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(provider, provider_user_id)
);

CREATE TABLE IF NOT EXISTS aniversarios (
  id SERIAL PRIMARY KEY,
  numero_contrato VARCHAR(50),
  contratante VARCHAR(255) NOT NULL,
  nome_cliente VARCHAR(255),
  celular VARCHAR(15) NOT NULL,
  dia INTEGER,
  mes INTEGER,
  data_aniversario DATE,
  campanha_id VARCHAR(80) NOT NULL REFERENCES campanhas(codigo),
  status VARCHAR(20) DEFAULT 'pendente',
  data_envio TIMESTAMP,
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  response JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lembretes (
  id SERIAL PRIMARY KEY,
  numero_contrato VARCHAR(50) NOT NULL,
  contratante VARCHAR(255) NOT NULL,
  celular VARCHAR(15) NOT NULL,
  tipo VARCHAR(50),
  vencimento DATE,
  linha_digitavel VARCHAR(255),
  tipo_mensalidade VARCHAR(100),
  valor_titulo NUMERIC(15,2),
  nome_pacote VARCHAR(100),
  campanha_id VARCHAR(80) NOT NULL REFERENCES campanhas(codigo),
  status VARCHAR(20) DEFAULT 'pendente',
  data_envio TIMESTAMP,
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  response JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS atrasos (
  id SERIAL PRIMARY KEY,
  numero_contrato VARCHAR(50) NOT NULL,
  contratante VARCHAR(255) NOT NULL,
  celular VARCHAR(15) NOT NULL,
  tipo VARCHAR(50),
  vencimento DATE,
  linha_digitavel VARCHAR(255),
  tipo_mensalidade VARCHAR(100),
  valor_titulo NUMERIC(15,2),
  nome_pacote VARCHAR(100),
  campanha_id VARCHAR(80) NOT NULL REFERENCES campanhas(codigo),
  status VARCHAR(20) DEFAULT 'pendente',
  data_envio TIMESTAMP,
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  response JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS suspensos (
  id SERIAL PRIMARY KEY,
  numero_contrato VARCHAR(50) NOT NULL,
  contratante VARCHAR(255) NOT NULL,
  celular VARCHAR(15) NOT NULL,
  tipo VARCHAR(50),
  data_suspensao DATE,
  campanha_id VARCHAR(80) NOT NULL REFERENCES campanhas(codigo),
  status VARCHAR(20) DEFAULT 'pendente',
  data_envio TIMESTAMP,
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  response JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logs_envios (
  id SERIAL PRIMARY KEY,
  campanhaid VARCHAR(80) NOT NULL REFERENCES campanhas(codigo),
  campanhanome VARCHAR(255) NOT NULL,
  numero VARCHAR(20) NOT NULL,
  contratante VARCHAR(255) NOT NULL,
  mensagem TEXT NOT NULL,
  status VARCHAR(30) DEFAULT 'pendente',
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  response JSONB DEFAULT '{}',
  erro_tecnico TEXT,
  contexto JSONB DEFAULT '{}',
  numero_contrato VARCHAR(50),
  provider VARCHAR(50),
  delivery_status VARCHAR(50),
  delivered_at TIMESTAMP,
  read_at TIMESTAMP,
  provider_event JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sincronizacoes (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(20) NOT NULL,
  importados INTEGER DEFAULT 0,
  atualizados INTEGER DEFAULT 0,
  ignorados INTEGER DEFAULT 0,
  total INTEGER DEFAULT 0,
  duracao_segundos NUMERIC(10,2),
  data_execucao TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dispatch_jobs (
  id BIGSERIAL PRIMARY KEY,
  tipo VARCHAR(50) DEFAULT 'disparar_todas',
  payload JSONB DEFAULT '{}',
  status VARCHAR(30) DEFAULT 'queued',
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  locked_at TIMESTAMP,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  error_message TEXT,
  result JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS provider_webhook_events (
  id BIGSERIAL PRIMARY KEY,
  provider VARCHAR(50) NOT NULL,
  event_type VARCHAR(80),
  dispatchid VARCHAR(100),
  traceid VARCHAR(100),
  status VARCHAR(80),
  payload JSONB NOT NULL,
  received_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_logs_envios_dispatchid ON logs_envios(dispatchid);
CREATE INDEX IF NOT EXISTS idx_logs_envios_traceid ON logs_envios(traceid);
CREATE INDEX IF NOT EXISTS idx_auth_sessoes_usuario_id ON auth_sessoes(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessoes_expires_at ON auth_sessoes(expires_at);
CREATE INDEX IF NOT EXISTS idx_aniversarios_campanha_id ON aniversarios(campanha_id);
CREATE INDEX IF NOT EXISTS idx_lembretes_campanha_id ON lembretes(campanha_id);
CREATE INDEX IF NOT EXISTS idx_atrasos_campanha_id ON atrasos(campanha_id);
CREATE INDEX IF NOT EXISTS idx_suspensos_campanha_id ON suspensos(campanha_id);
CREATE INDEX IF NOT EXISTS idx_logs_envios_campanhaid ON logs_envios(campanhaid);
CREATE INDEX IF NOT EXISTS idx_aniversarios_status_campanha ON aniversarios(status, campanha_id);
CREATE INDEX IF NOT EXISTS idx_lembretes_status_campanha ON lembretes(status, campanha_id);
CREATE INDEX IF NOT EXISTS idx_atrasos_status_campanha ON atrasos(status, campanha_id);
CREATE INDEX IF NOT EXISTS idx_suspensos_status_campanha ON suspensos(status, campanha_id);
CREATE INDEX IF NOT EXISTS idx_dispatch_jobs_status ON dispatch_jobs(status, created_at);

CREATE TABLE IF NOT EXISTS fonte_aniversarios (
  numero_contrato VARCHAR(50),
  contratante VARCHAR(255),
  nome_cliente VARCHAR(255),
  celular VARCHAR(20),
  nascimento DATE,
  tipo VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS fonte_lembretes (
  numero_contrato VARCHAR(50),
  contratante VARCHAR(255),
  celular VARCHAR(20),
  tipo_mensalidade VARCHAR(100),
  vencimento DATE,
  linha_digitavel VARCHAR(255),
  tipo VARCHAR(50),
  valor_titulo NUMERIC(15,2),
  nome_pacote VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS fonte_atrasos (
  numero_contrato VARCHAR(50),
  contratante VARCHAR(255),
  celular VARCHAR(20),
  tipo_mensalidade VARCHAR(100),
  vencimento DATE,
  linha_digitavel VARCHAR(255),
  tipo VARCHAR(50),
  valor_titulo NUMERIC(15,2),
  nome_pacote VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS fonte_suspensos (
  numero_contrato VARCHAR(50),
  contratante VARCHAR(255),
  celular VARCHAR(20),
  data_suspensao DATE,
  tipo VARCHAR(50)
);
