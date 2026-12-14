const isCoachRange = range => range.system === 'coach_system'

// 教練角色可用個人設定加開服務。自訂角色須至少包含一項教練服務。
function canUseCoachServices (roles) {
  return roles.some(role => role.name === 'coach' || role.ranges.some(isCoachRange))
}

function isActiveCoach (access) {
  return access.ranges.some(group => group.name === 'coach_system')
}

// 舊版 API 與 JWT 的顯示欄位，不能用來判斷 API 權限。
const displayRole = access => isActiveCoach(access) ? 'COACH' : 'USER'

module.exports = { isCoachRange, canUseCoachServices, isActiveCoach, displayRole }
