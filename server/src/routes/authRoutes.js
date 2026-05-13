const express = require('express');
const { body, param, validationResult } = require('express-validator');
const authService = require('../services/authService');
const {
  extractBearerToken,
  requireAdmin,
  requireAuth,
} = require('../middleware/authMiddleware');

const router = express.Router();

function getFrontendRedirectBaseUrl() {
  return String(process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)[0];
}

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

router.post(
  '/login',
  [
    body('usuario').optional().isString().trim().notEmpty(),
    body('email').optional().isString().trim().notEmpty(),
    body('senha').isString().notEmpty(),
    validate,
  ],
  async (req, res, next) => {
    try {
      const usuario = req.body.usuario || req.body.email;
      if (!usuario) {
        return res.status(400).json({ erro: 'Usuário é obrigatório' });
      }

      const result = await authService.loginWithPassword(usuario, req.body.senha);
      return res.json(result);
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        erro: error.message || 'Erro ao autenticar',
      });
    }
  }
);

router.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(extractBearerToken(req));
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const users = await authService.listUsers();
    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/users',
  requireAuth,
  requireAdmin,
  [
    body('nome').isString().trim().isLength({ min: 2 }),
    body('email').isEmail().normalizeEmail(),
    body('senha').isString().isLength({ min: 6 }),
    body('role').optional().isIn(['admin', 'operador']),
    body('ativo').optional().isBoolean(),
    validate,
  ],
  async (req, res) => {
    try {
      const user = await authService.createUser(req.body);
      return res.status(201).json({ user });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ erro: 'E-mail já cadastrado' });
      }

      return res.status(error.statusCode || 500).json({
        erro: error.message || 'Erro ao criar usuário',
      });
    }
  }
);

router.put(
  '/users/:id',
  requireAuth,
  requireAdmin,
  [
    param('id').isInt({ min: 1 }),
    body('nome').optional().isString().trim().isLength({ min: 2 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('senha').optional().isString().isLength({ min: 6 }),
    body('role').optional().isIn(['admin', 'operador']),
    body('ativo').optional().isBoolean(),
    validate,
  ],
  async (req, res) => {
    try {
      const user = await authService.updateUser(req.params.id, req.body);
      if (!user) return res.status(404).json({ erro: 'Usuário não encontrado' });
      return res.json({ user });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ erro: 'E-mail já cadastrado' });
      }

      return res.status(error.statusCode || 500).json({
        erro: error.message || 'Erro ao atualizar usuário',
      });
    }
  }
);

router.delete(
  '/users/:id',
  requireAuth,
  requireAdmin,
  [param('id').isInt({ min: 1 }), validate],
  async (req, res) => {
    if (String(req.user.id) === String(req.params.id)) {
      return res.status(400).json({
        erro: 'O administrador logado não pode desativar o próprio usuário',
      });
    }

    try {
      const user = await authService.deactivateUser(req.params.id);
      if (!user) return res.status(404).json({ erro: 'Usuário não encontrado' });
      return res.json({ user });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        erro: error.message || 'Erro ao remover usuário',
      });
    }
  }
);

router.get('/providers', (req, res) => {
  const google = authService.getOAuthProviderConfig('google');
  const microsoft = authService.getOAuthProviderConfig('microsoft');
  res.json({
    providers: [
      { id: 'google', name: google.name, enabled: google.enabled },
      { id: 'microsoft', name: microsoft.name, enabled: microsoft.enabled },
    ],
  });
});

router.get(
  '/oauth/:provider',
  [param('provider').isIn(['google', 'microsoft']), validate],
  (req, res) => {
    const authUrl = authService.buildOAuthUrl(req.params.provider);
    if (!authUrl) {
      return res.status(501).json({
        erro: 'Provider OAuth ainda não configurado',
        provider: req.params.provider,
      });
    }

    return res.json({ authUrl });
  }
);

router.get(
  '/oauth/:provider/callback',
  [param('provider').isIn(['google', 'microsoft']), validate],
  async (req, res, next) => {
    try {
      const code = req.query.code ? String(req.query.code) : null;
      if (!code) {
        return res.status(400).json({ erro: 'Código OAuth ausente' });
      }

      const result = await authService.loginWithOAuthCode(req.params.provider, code);
      const redirectUrl = new URL('/login', getFrontendRedirectBaseUrl());
      redirectUrl.searchParams.set('token', result.token);

      return res.redirect(redirectUrl.toString());
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
