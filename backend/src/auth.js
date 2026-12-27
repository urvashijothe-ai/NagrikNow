const jwt = require('jsonwebtoken');
const { readCollection } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'nagriknow-demo-local-secret-change-in-production-2026';

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function extractUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const users = readCollection('users', []);
    return users.find((u) => u.id === payload.sub) || null;
  } catch {
    return null;
  }
}

function optionalAuth(req, _res, next) {
  req.user = extractUser(req);
  next();
}

function requireAuth(req, res, next) {
  const user = extractUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    const user = extractUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    if (!roles.includes(user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires role: ${roles.join(' or ')}.`,
      });
    }
    req.user = user;
    next();
  };
}

module.exports = {
  JWT_SECRET,
  signToken,
  optionalAuth,
  requireAuth,
  requireRole,
};
