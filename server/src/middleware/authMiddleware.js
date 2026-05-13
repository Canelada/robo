const authService = require('../services/authService');

function extractBearerToken(req) {
  const authorization = req.headers.authorization || '';
  if (!authorization.startsWith('Bearer ')) return null;
  return authorization.slice(7).trim();
}

async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    const user = await authService.getUserByToken(token);

    if (!user) {
      return res.status(401).json({ erro: 'Não autenticado' });
    }

    req.user = user;
    req.authToken = token;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ erro: 'Acesso restrito ao administrador' });
  }

  return next();
}

module.exports = {
  extractBearerToken,
  requireAdmin,
  requireAuth,
};
