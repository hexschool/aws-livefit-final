const role = require('../services/role')
const permission = require('../services/permission')

function action (handler, status = 200) {
  return async (req, res, next) => {
    try {
      const data = await handler(req)
      res.status(status).json({ status: 'success', data })
    } catch (error) { next(error) }
  }
}

module.exports = {
  listUsers: action(req => permission.listUsers(req.query)),
  listRoles: action(() => role.listRoles()),
  listRanges: action(req => role.listRanges(req.query.role)),
  createRole: action(req => role.saveRole(req.user, req.body?.name, req.body || {}, true), 201),
  updateRole: action(req => role.saveRole(req.user, req.params.name, req.body || {}, false)),
  setRoleRanges: action(req => role.setRoleRanges(req.user, req.params.name, req.body?.ranges)),
  getUserPermissions: action(req => permission.getUserPermissions(req.params.userId)),
  setUserRanges: action(req => permission.setUserRanges(req.user, req.params.userId, req.body?.ranges)),
  setUserRoles: action(req => permission.setUserRoles(req.user, req.params.userId, req.body?.roles, { reset: req.body?.reset })),
  promote: action(req => permission.setUserRoles(req.user, req.params.userId, null, { promoteOnly: true }), 201)
}
