const ADMIN_ROLES = new Set(['Admin']);

function isAdminRole(role) {
  return ADMIN_ROLES.has(role);
}

/**
 * Middleware enforcing that authenticated req.user has one of the allowed roles.
 */
function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required.'
      });
    }
    if (!allowed.has(req.user.role)) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Access Denied. Administrator permission required.'
      });
    }
    next();
  };
}

const requireAdmin = requireRole('Admin');

module.exports = {
  ADMIN_ROLES,
  isAdminRole,
  requireRole,
  requireAdmin
};
