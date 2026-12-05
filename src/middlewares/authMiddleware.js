const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Valida o token JWT e anexa os dados do usuário (com nivel_acesso) em req.usuario
exports.autenticar = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

    if (!token) {
      return res.status(401).json({ mensagem: 'Token não fornecido.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    let nivelAcesso = (decoded.nivel_acesso || decoded.nivel || '')
      .toUpperCase()
      .trim();

    if (!nivelAcesso && decoded.id) {
      const [rows] = await db.query(
        'SELECT nivel_acesso FROM usuarios WHERE id = ?',
        [decoded.id],
      );
      if (rows.length > 0) {
        nivelAcesso = String(rows[0].nivel_acesso || '')
          .toUpperCase()
          .trim();
      }
    }

    if (!nivelAcesso) {
      return res
        .status(403)
        .json({ mensagem: 'Nível de acesso não identificado no token.' });
    }

    req.usuario = {
      id: decoded.id,
      nivel_acesso: nivelAcesso,
      nivel: nivelAcesso,
    };

    return next();
  } catch (err) {
    return res.status(401).json({ mensagem: 'Token inválido ou expirado.' });
  }
};

// Restringe a rota aos níveis informados (ex: 'GESTOR', 'ADMIN')
exports.autorizarNivel = (...niveisPermitidos) => {
  const permitidos = niveisPermitidos.map((n) =>
    String(n).toUpperCase().trim(),
  );

  return (req, res, next) => {
    const nivelAtual = (req.usuario?.nivel_acesso || req.usuario?.nivel || '')
      .toUpperCase()
      .trim();

    if (!nivelAtual || !permitidos.includes(nivelAtual)) {
      return res.status(403).json({
        mensagem: 'Acesso negado para o seu nível de permissão.',
      });
    }

    return next();
  };
};
