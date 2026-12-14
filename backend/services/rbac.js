// 與業務無關。角色提供預設值，相同服務只算一次，最後套用個人加開或停用。
function effectiveRanges (roles, overrides = []) {
  const byId = new Map()
  for (const role of roles) {
    for (const range of role.ranges) byId.set(range.id, range)
  }
  for (const { range, allowed } of overrides) {
    if (allowed) byId.set(range.id, range)
    else byId.delete(range.id)
  }
  return [...byId.values()]
}

function overrideDiff (defaults, selected, editable) {
  const assigned = new Set(defaults.map(item => item.id))
  const wanted = new Set(selected.map(item => item.id))
  return editable.filter(item => assigned.has(item.id) !== wanted.has(item.id))
    .map(item => ({ range_id: item.id, allowed: wanted.has(item.id) }))
}

function hasAllowPermission (access, system, names) {
  const group = access?.ranges.find(group => group.name === system)
  return Boolean(group && names.length && names.every(name => group.sub_ranges.some(item => item.name === name)))
}

module.exports = { effectiveRanges, overrideDiff, hasAllowPermission }
