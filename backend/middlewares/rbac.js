const { hasAllowPermission } = require('../services/rbac')

module.exports = ({ system, ranges = [] } = {}) => (req, res, next) => {
  if (!hasAllowPermission(req.access, system, ranges)) {
    return res.status(403).json({ status: 'failed', message: '沒有此操作的權限' })
  }
  next()
}
