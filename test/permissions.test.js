const { effectiveRanges, overrideDiff, hasAllowPermission } = require('../backend/services/rbac')
const { accessFor } = require('../backend/services/access')
const Range = require('../backend/entities/SystemRange').options.target
const { groupRanges } = require('../backend/services/access')

const group = { id: 30, name: 'coach_system', cht_name: '教練管理' }
const attendance = Object.assign(new Range(), {
  id: 915, group,
  permission: { id: 204, name: 'coach_attendance', cht_name: '學員點名', hint: '限本人課程' }
})

test('回傳關聯 ID，不把權限定義 ID 當成表單的勾選值', () => {
  const [system] = groupRanges([attendance], { includeHint: true })
  expect(system.system_id).toBe(group.id)
  expect(system.sub_ranges).toEqual([{ id: attendance.id, name: 'coach_attendance', cht_name: '學員點名', hint: '限本人課程' }])
})

test('新服務未指派就不生效，授權後依代碼放行', () => {
  const user = { roles: [{ name: 'coach', ranges: [] }] }
  const allowed = () => hasAllowPermission(accessFor(user), 'coach_system', ['coach_attendance'])
  expect(allowed()).toBe(false)
  user.roles[0].ranges.push(attendance)
  expect(allowed()).toBe(true)
})

test('通用計算不依賴角色名稱，保留多角色聯集，只儲存實際差異', () => {
  const [a, b, c] = [1, 2, 3].map(id => ({ id, system: 'library' }))
  const roles = [{ ranges: [a, b] }, { ranges: [b] }]
  const defaults = effectiveRanges(roles)
  expect(defaults).toEqual([a, b])
  expect(overrideDiff(defaults, [b, c], [a, b, c])).toEqual([
    { range_id: 1, allowed: false }, { range_id: 3, allowed: true }
  ])
  expect(effectiveRanges(roles, [{ range: a, allowed: false }, { range: c, allowed: true }])).toEqual([b, c])
})

test('自訂角色失去最後一項教練服務，個人加開不能獨自保留教練資格', () => {
  const courses = Object.assign(new Range(), {
    id: 914, group, permission: { id: 201, name: 'coach_courses', cht_name: '課程管理' }
  })
  const role = { name: 'assistant', ranges: [courses] }
  const user = { roles: [role], overrides: [{ range: attendance, allowed: true }] }
  expect(accessFor(user).ranges[0].sub_ranges).toHaveLength(2)
  role.ranges = []
  expect(accessFor(user).ranges).toEqual([])
})
