const { In, IsNull } = require('typeorm')
const { accessFor } = require('../services/access')
const { accessRelations } = require('./access-relations')
const { isActiveCoach } = require('../services/coach-policy')

// 只供公開查詢使用。與授權同一筆交易更新，不拿 is_active 來放行管理 API。
async function syncCoachProfiles (manager, { userId, roleName } = {}) {
  let ids
  if (userId) ids = [userId]
  else if (roleName) {
    ids = (await manager.query(
      'SELECT user_id FROM "USER_ROLE" WHERE role_name = $1 ORDER BY user_id', [roleName]
    )).map(row => row.user_id)
  } else {
    // 只有升級前的資料沒有狀態。新授權一律明確寫入 true 或 false。
    ids = (await manager.findBy('Coach', { is_active: IsNull() })).map(row => row.user_id)
  }
  for (let offset = 0; offset < ids.length; offset += 250) {
    const affected = await manager.find('User', {
      where: { id: In(ids.slice(offset, offset + 250)) }, relations: accessRelations
    })
    const active = []
    const inactive = []
    for (const user of affected) {
      if (isActiveCoach(accessFor(user))) active.push(user.id)
      else inactive.push(user.id)
    }
    if (inactive.length) await manager.update('Coach', { user_id: In(inactive) }, { is_active: false })
    if (active.length) {
      await manager.createQueryBuilder().insert().into('Coach')
        .values(active.map(id => ({ user_id: id, is_active: true, experience_years: 0, description: '' })))
        .orUpdate(['is_active'], ['user_id'], { skipUpdateIfNoValuesChanged: true }).execute()
    }
  }
}

module.exports = { syncCoachProfiles }
