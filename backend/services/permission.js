const fail = require('../utils/fail')
const repository = require('../repositories/permission')
const { effectiveRanges, overrideDiff } = require('./rbac')
const { accessFor, groupRanges } = require('./access')
const { canUseCoachServices, isCoachRange } = require('./coach-policy')
const { choices, editable, managesRoles, selectedRanges, changePermission } = require('./permission-rules')

const pageSize = 15

function userInfo (user) {
  const info = { id: user.id, name: user.name, email: user.email, roles: user.roles.map(role => role.name) }
  if (user.overrides?.length) info.customized = true
  return info
}

async function listUsers ({ q, page }) {
  const [users, total] = await repository.search(q, Number(page), pageSize)
  return { users: users.map(userInfo), total, pages: Math.ceil(total / pageSize) }
}

function allowedForUser (user) {
  const canCoach = canUseCoachServices(user.roles)
  return item => !isCoachRange(item) || canCoach
}

function permissionInfo (user) {
  const defaults = groupRanges(effectiveRanges(user.roles))
  const overrides = user.overrides.map(({ range, allowed }) => ({ name: range.cht_name, allowed }))
  return { ...userInfo(user), defaults, ranges: accessFor(user).ranges, overrides }
}

async function getUserPermissions (userId) {
  const user = await repository.user(userId)
  if (!user) fail(404, '找不到會員')
  return { ...permissionInfo(user), choices: choices(await repository.ranges(), allowedForUser(user)) }
}

function userState (user) {
  const overrides = user.overrides.map(({ range, allowed }) => ({ name: range.name, allowed }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { roles: user.roles.map(role => role.name).sort(), overrides }
}

function editUser (actor, userId, required, action, edit) {
  return changePermission(actor, required, async (tx, access) => {
    const user = await tx.user(userId)
    if (!user) fail(404, '找不到會員')
    if (user.id === actor.id || user.roles.some(role => role.name === 'admin')) {
      fail(403, '無法變更自己或最高管理者的權限')
    }
    const before = userState(user)
    const coach = await edit(tx, user, access)
    const updated = await tx.user(user.id)
    return {
      result: action === 'user.roles' ? { user: userInfo(updated), coach } : permissionInfo(updated),
      action, targetType: 'user', targetKey: user.id, before, after: userState(updated)
    }
  })
}

async function setUserRoles (actor, userId, names, { promoteOnly = false, reset = false } = {}) {
  return editUser(actor, userId, 'admin_user_management', 'user.roles', async (tx, user, access) => {
    const current = user.roles.map(role => role.name)
    if (promoteOnly && current.includes('coach')) fail(409, '使用者已經是教練')
    const requested = [...new Set(['member', ...(promoteOnly ? [...current, 'coach'] : names)])]
    if (requested.includes('admin')) fail(403, '無法指派最高管理者')
    if (!managesRoles(access) && [...current, ...requested].some(name => !['member', 'coach'].includes(name))) {
      fail(403, '僅最高管理者可調整後台人員的角色')
    }
    if (user.overrides.length) {
      if (!managesRoles(access)) fail(403, '個人權限僅限最高管理者調整')
      if (reset !== true) fail(409, '此會員有個人設定，請先確認要改用新角色權限')
    }
    const roles = await tx.rolesByName(requested)
    if (roles.length !== requested.length) fail(400, '找不到指定的角色')
    return tx.replaceUserRoles(user, roles)
  })
}

async function setUserRanges (actor, userId, ids) {
  return editUser(actor, userId, 'admin_role_management', 'user.ranges', async (tx, user) => {
    const all = await tx.ranges()
    const selected = selectedRanges(all, ids)
    if (!selected.every(allowedForUser(user))) {
      fail(403, '請先指派教練或有教練服務的角色')
    }
    const changes = overrideDiff(effectiveRanges(user.roles), selected, all.filter(editable))
    await tx.replaceOverrides(user.id, changes)
  })
}

async function history ({ type, target, before }) {
  const limit = 10
  const rows = await repository.history(type, target, before, limit + 1)
  const entries = rows.slice(0, limit)
  return { entries, next: rows.length > limit ? entries.at(-1).id : null }
}

module.exports = { history, listUsers, setUserRoles, getUserPermissions, setUserRanges }
