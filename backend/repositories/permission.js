const { ILike, In } = require('typeorm')
const { dataSource } = require('../db/data-source')
const { syncCoachProfiles } = require('../db/coach-access')
const { accessRelations, roleRelations, rangeRelations } = require('../db/access-relations')

// 所有查詢都綁在傳入的 manager，交易內不借用全域連線。
function reader (manager) {
  const roles = manager.getRepository('Role')
  const users = manager.getRepository('User')
  return {
    ranges: () => manager.find('SystemRange', { relations: rangeRelations }),
    roles: () => roles.find({ relations: roleRelations, order: { name: 'ASC' } }),
    role: name => roles.findOne({ where: { name }, relations: roleRelations }),
    rolesByName: names => roles.findBy({ name: In(names) }),
    user: id => users.findOne({ where: { id }, relations: accessRelations }),
    search (text, page, size) {
      const match = ILike('%' + text.trim() + '%')
      return users.findAndCount({
        where: [{ email: match }, { name: match }],
        relations: { roles: true, overrides: true },
        order: { created_at: 'DESC', id: 'ASC' },
        take: size,
        skip: (page - 1) * size
      })
    }
  }
}

function writer (manager) {
  return {
    ...reader(manager),
    async createRole (info, ranges) {
      await manager.insert('Role', info)
      if (ranges.length) await manager.createQueryBuilder().relation('Role', 'ranges').of(info.name).add(ranges)
    },
    updateRole: info => manager.update('Role', { name: info.name }, info),
    async replaceRoleRanges (role, ranges) {
      await manager.save('Role', { ...role, ranges })
      await syncCoachProfiles(manager, { roleName: role.name })
    },
    async replaceUserRoles (user, roles) {
      if (user.overrides.length) await manager.delete('UserRange', { user_id: user.id })
      await manager.save('User', { id: user.id, roles })
      await syncCoachProfiles(manager, { userId: user.id })
      return manager.findOne('Coach', {
        where: { user_id: user.id, is_active: true }, select: { id: true }
      })
    },
    async replaceOverrides (userId, changes) {
      await manager.delete('UserRange', { user_id: userId })
      if (changes.length) await manager.insert('UserRange', changes.map(item => ({ ...item, user_id: userId })))
      await syncCoachProfiles(manager, { userId })
    },
    audit: entry => manager.insert('PermissionAudit', entry)
  }
}

function transaction (execute) {
  return dataSource.transaction(async manager => {
    // 角色與個人設定會改到同一批人。後台低頻寫入依序處理，讀取不取鎖。
    await manager.query("SELECT pg_advisory_xact_lock(hashtext('livefit.permission.write'))")
    return execute(writer(manager))
  })
}

module.exports = { ...reader(dataSource.manager), transaction }
