const jwt = require('jsonwebtoken');

function authMiddleware(role) {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      console.error('[AUTH] Token manquant dans la requête');
      return res.status(401).json({ message: 'Token manquant' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('[AUTH] Token valide pour user:', decoded.id, 'role:', decoded.role);
      if (role && decoded.role !== role) {
        console.error('[AUTH] Rôle insuffisant. Requis:', role, 'Actuel:', decoded.role);
        return res.status(403).json({ message: 'Accès interdit' });
      }
      req.user = decoded;
      next();
    } catch (error) {
      console.error('[AUTH] Token invalide:', error?.message || error);
      res.status(401).json({ message: 'Token invalide' });
    }
  };
}

module.exports = authMiddleware;
