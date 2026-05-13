const crypto = require('crypto');
const db = require('../database/database');

const SESSION_DAYS = Number(process.env.AUTH_SESSION_DAYS || 7);
const PBKDF2_ITERATIONS = 310000;
const PBKDF2_KEYLEN = 32;
const PBKDF2_DIGEST = 'sha256';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derivedKey = crypto.pbkdf2Sync(
    password,
    salt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN,
    PBKDF2_DIGEST
  );

  return `pbkdf2$${PBKDF2_DIGEST}$${PBKDF2_ITERATIONS}$${salt}$${derivedKey.toString('hex')}`;
}

function verifyPassword(password, storedHash) {
  if (!password || !storedHash) return false;

  const [algorithm, digest, iterationsRaw, salt, expectedHash] = storedHash.split('$');
  if (algorithm !== 'pbkdf2' || !digest || !iterationsRaw || !salt || !expectedHash) {
    return false;
  }

  const derivedKey = crypto.pbkdf2Sync(
    password,
    salt,
    Number(iterationsRaw),
    Buffer.from(expectedHash, 'hex').length,
    digest
  );
  const expected = Buffer.from(expectedHash, 'hex');

  return expected.length === derivedKey.length && crypto.timingSafeEqual(expected, derivedKey);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    role: row.role,
    ativo: row.ativo,
    ultimoLoginAt: row.ultimo_login_at,
    createdAt: row.created_at,
  };
}

async function createSession(usuarioId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.query(
    `
      INSERT INTO auth_sessoes (usuario_id, token_hash, expires_at)
      VALUES ($1, $2, $3)
    `,
    [usuarioId, hashToken(token), expiresAt]
  );

  return { token, expiresAt };
}

async function loginWithPassword(identifier, password) {
  const normalizedIdentifier = normalizeEmail(identifier);
  const { rows } = await db.query(
    `
      SELECT id, nome, email, senha_hash, role, ativo
      FROM usuarios
      WHERE email = $1 OR LOWER(nome) = $1
      LIMIT 1
    `,
    [normalizedIdentifier]
  );
  const user = rows[0];

  if (!user || !user.ativo || !verifyPassword(password, user.senha_hash)) {
    const error = new Error('Usuário ou senha inválidos');
    error.statusCode = 401;
    throw error;
  }

  const session = await createSession(user.id);
  await db.query('UPDATE usuarios SET ultimo_login_at = NOW() WHERE id = $1', [user.id]);

  return {
    user: publicUser(user),
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

async function getUserByToken(token) {
  if (!token) return null;

  const { rows } = await db.query(
    `
      SELECT u.id, u.nome, u.email, u.role
      FROM auth_sessoes s
      JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = $1
        AND s.revoked_at IS NULL
        AND s.expires_at > NOW()
        AND u.ativo = true
      LIMIT 1
    `,
    [hashToken(token)]
  );

  return publicUser(rows[0]);
}

async function logout(token) {
  if (!token) return;
  await db.query(
    `
      UPDATE auth_sessoes
      SET revoked_at = NOW()
      WHERE token_hash = $1
        AND revoked_at IS NULL
    `,
    [hashToken(token)]
  );
}

async function listUsers() {
  const { rows } = await db.query(
    `
      SELECT id, nome, email, role, ativo, ultimo_login_at, created_at
      FROM usuarios
      ORDER BY ativo DESC, nome ASC
    `
  );

  return rows.map(publicUser);
}

async function createUser({ nome, email, senha, role = 'admin', ativo = true }) {
  const normalizedEmail = normalizeEmail(email);
  const { rows } = await db.query(
    `
      INSERT INTO usuarios (nome, email, senha_hash, role, ativo)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, nome, email, role, ativo, ultimo_login_at, created_at
    `,
    [nome, normalizedEmail, hashPassword(senha), role, ativo]
  );

  return publicUser(rows[0]);
}

async function updateUser(id, { nome, email, senha, role, ativo }) {
  const fields = [];
  const params = [];

  if (nome !== undefined) {
    params.push(nome);
    fields.push(`nome = $${params.length}`);
  }

  if (email !== undefined) {
    params.push(normalizeEmail(email));
    fields.push(`email = $${params.length}`);
  }

  if (senha) {
    params.push(hashPassword(senha));
    fields.push(`senha_hash = $${params.length}`);
  }

  if (role !== undefined) {
    params.push(role);
    fields.push(`role = $${params.length}`);
  }

  if (ativo !== undefined) {
    params.push(Boolean(ativo));
    fields.push(`ativo = $${params.length}`);
  }

  if (fields.length === 0) {
    const { rows } = await db.query(
      `
        SELECT id, nome, email, role, ativo, ultimo_login_at, created_at
        FROM usuarios
        WHERE id = $1
      `,
      [id]
    );
    return publicUser(rows[0]);
  }

  params.push(id);
  const { rows } = await db.query(
    `
      UPDATE usuarios
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE id = $${params.length}
      RETURNING id, nome, email, role, ativo, ultimo_login_at, created_at
    `,
    params
  );

  return publicUser(rows[0]);
}

async function deactivateUser(id) {
  const { rows } = await db.query(
    `
      UPDATE usuarios
      SET ativo = false, updated_at = NOW()
      WHERE id = $1
      RETURNING id, nome, email, role, ativo, ultimo_login_at, created_at
    `,
    [id]
  );

  await db.query(
    `
      UPDATE auth_sessoes
      SET revoked_at = NOW()
      WHERE usuario_id = $1
        AND revoked_at IS NULL
    `,
    [id]
  );

  return publicUser(rows[0]);
}

async function ensureDefaultUser() {
  const email = normalizeEmail(process.env.AUTH_ADMIN_EMAIL || 'admin@lcrobo.local');
  const password = process.env.AUTH_ADMIN_PASSWORD;
  const nome = process.env.AUTH_ADMIN_NAME || 'Administrador';

  if (!password) {
    throw new Error('AUTH_ADMIN_PASSWORD é obrigatório para criar o usuário administrador inicial');
  }

  const { rows } = await db.query('SELECT id FROM usuarios WHERE email = $1 LIMIT 1', [email]);
  if (rows.length > 0) return;

  await db.query(
    `
      INSERT INTO usuarios (nome, email, senha_hash, role)
      VALUES ($1, $2, $3, 'admin')
    `,
    [nome, email, hashPassword(password)]
  );
}

function getOAuthProviderConfig(provider) {
  const normalized = String(provider || '').toLowerCase();
  const configs = {
    google: {
      name: 'Google',
      enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      redirectUri: process.env.GOOGLE_REDIRECT_URI,
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      userInfoUrl: 'https://www.googleapis.com/oauth2/v3/userinfo',
      scope: 'openid email profile',
    },
    microsoft: {
      name: 'Microsoft',
      enabled: Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
      clientId: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      redirectUri: process.env.MICROSOFT_REDIRECT_URI,
      authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
      userInfoUrl: 'https://graph.microsoft.com/v1.0/me',
      scope: 'openid email profile User.Read',
    },
  };

  return configs[normalized] || null;
}

function buildOAuthUrl(provider) {
  const config = getOAuthProviderConfig(provider);
  if (!config || !config.enabled || !config.redirectUri) return null;

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scope,
    state: crypto.randomBytes(16).toString('hex'),
  });

  return `${config.authUrl}?${params.toString()}`;
}

async function exchangeOAuthCode(provider, code) {
  const config = getOAuthProviderConfig(provider);
  if (!config || !config.enabled || !config.redirectUri) {
    const error = new Error('Provider OAuth não configurado');
    error.statusCode = 501;
    throw error;
  }

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: config.redirectUri,
  });

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const error = new Error('Falha ao trocar código OAuth');
    error.statusCode = 401;
    throw error;
  }

  return response.json();
}

async function fetchOAuthProfile(provider, accessToken) {
  const config = getOAuthProviderConfig(provider);
  const response = await fetch(config.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const error = new Error('Falha ao buscar perfil OAuth');
    error.statusCode = 401;
    throw error;
  }

  const profile = await response.json();

  if (provider === 'microsoft') {
    return {
      providerUserId: profile.id,
      email: normalizeEmail(profile.mail || profile.userPrincipalName),
      nome: profile.displayName || profile.mail || profile.userPrincipalName,
    };
  }

  return {
    providerUserId: profile.sub,
    email: normalizeEmail(profile.email),
    nome: profile.name || profile.email,
  };
}

async function loginWithOAuthCode(provider, code) {
  const normalizedProvider = String(provider || '').toLowerCase();
  const tokenData = await exchangeOAuthCode(normalizedProvider, code);
  const profile = await fetchOAuthProfile(normalizedProvider, tokenData.access_token);

  if (!profile.providerUserId || !profile.email) {
    const error = new Error('Perfil OAuth sem e-mail identificável');
    error.statusCode = 401;
    throw error;
  }

  await db.query('BEGIN');
  try {
    let userResult = await db.query(
      `
        SELECT u.id, u.nome, u.email, u.role
        FROM auth_identidades i
        JOIN usuarios u ON u.id = i.usuario_id
        WHERE i.provider = $1
          AND i.provider_user_id = $2
        LIMIT 1
      `,
      [normalizedProvider, profile.providerUserId]
    );

    if (userResult.rows.length === 0) {
      userResult = await db.query(
        `
          INSERT INTO usuarios (nome, email, role)
          VALUES ($1, $2, 'admin')
          ON CONFLICT (email) DO UPDATE
          SET nome = COALESCE(usuarios.nome, EXCLUDED.nome),
              updated_at = NOW()
          RETURNING id, nome, email, role
        `,
        [profile.nome || profile.email, profile.email]
      );

      await db.query(
        `
          INSERT INTO auth_identidades (usuario_id, provider, provider_user_id, email)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (provider, provider_user_id) DO UPDATE
          SET email = EXCLUDED.email,
              updated_at = NOW()
        `,
        [
          userResult.rows[0].id,
          normalizedProvider,
          profile.providerUserId,
          profile.email,
        ]
      );
    }

    const user = userResult.rows[0];
    const session = await createSession(user.id);
    await db.query('UPDATE usuarios SET ultimo_login_at = NOW() WHERE id = $1', [user.id]);
    await db.query('COMMIT');

    return {
      user: publicUser(user),
      token: session.token,
      expiresAt: session.expiresAt,
    };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

module.exports = {
  buildOAuthUrl,
  createUser,
  deactivateUser,
  ensureDefaultUser,
  getOAuthProviderConfig,
  getUserByToken,
  listUsers,
  loginWithOAuthCode,
  loginWithPassword,
  logout,
  updateUser,
};
