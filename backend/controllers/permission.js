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
  listUsers: action(req => permission.listUsers(req.input.query)),
  listRoles: action(() => role.listRoles()),
  listRanges: action(req => role.listRanges(req.input.query.role)),
  createRole: action(req => role.saveRole(req.user, req.input.body.name, req.input.body, true), 201),
  updateRole: action(req => role.saveRole(req.user, req.input.params.name, req.input.body, false)),
  setRoleRanges: action(req => role.setRoleRanges(req.user, req.input.params.name, req.input.body.ranges)),
  getUserPermissions: action(req => permission.getUserPermissions(req.input.params.userId)),
  setUserRanges: action(req => permission.setUserRanges(req.user, req.input.params.userId, req.input.body.ranges)),
  setUserRoles: action(req => permission.setUserRoles(req.user, req.input.params.userId, req.input.body.roles, { reset: req.input.body.reset })),
  promote: action(req => permission.setUserRoles(req.user, req.input.params.userId, null, { promoteOnly: true }), 201)
}
