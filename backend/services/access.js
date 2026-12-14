const { effectiveRanges } = require('./rbac')
const { canUseCoachServices, isCoachRange } = require('./coach-policy')

function groupRanges (ranges, { includeHint = false } = {}) {
  const groups = new Map()
  for (const item of [...ranges].sort((a, b) => a.id - b.id)) {
    const { group, permission, id } = item
    if (!groups.has(group.id)) {
      groups.set(group.id, { system_id: group.id, name: group.name, cht_name: group.cht_name, sub_ranges: [] })
    }
    const service = { id, name: permission.name, cht_name: permission.cht_name }
    if (includeHint) service.hint = permission.hint
    groups.get(group.id).sub_ranges.push(service)
  }
  return [...groups.values()]
}

function accessFor ({ roles, overrides = [] }) {
  const applicable = canUseCoachServices(roles)
    ? overrides
    : overrides.filter(({ range }) => !isCoachRange(range))
  return {
    roles: roles.map(role => role.name).sort((a, b) => Number(b === 'member') - Number(a === 'member') || a.localeCompare(b)),
    ranges: groupRanges(effectiveRanges(roles, applicable))
  }
}

module.exports = { accessFor, groupRanges }
