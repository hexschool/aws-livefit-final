const { loadRangeIds } = require('./range-ids')
let grantsByCode
const {
  api, adminAuth, signupAndLogin, rand, createSkill, createCourse,
  buyPackage, createCreditPackage, bookCourse, expectSuccess
} = require('./helpers')

const auth = user => ({ Authorization: 'Bearer ' + user.token })
const assign = (actor, user, roles) => api().put('/api/admin/users/' + user.userId + '/permission/roles')
  .set(actor).send({ roles })
const profile = user => api().get('/api/users/profile').set(auth(user))
const coach = user => api().get('/api/admin/coaches').set(auth(user))
const permissions = async user => (await profile(user)).body.data.user.ranges.flatMap(group =>
  group.sub_ranges.map(item => item.name))
let admin
beforeAll(async () => {
  admin = await adminAuth()
  grantsByCode = await loadRangeIds(admin)
})

test('會員無法自行升級、列出會員、管理角色或改動技能', async () => {
  const member = await signupAndLogin({ role: 'COACH', roles: ['admin'] })
  expect((await profile(member)).body.data.user.roles).toEqual(['member'])
  expect((await assign(auth(member), member, ['coach'])).status).toBe(403)
  expect((await api().post('/api/admin/coaches/' + member.userId).set(auth(member))).status).toBe(403)
  for (const path of ['/users/list', '/permission/roles', '/permission/ranges']) {
    expect((await api().get('/api/admin' + path).set(auth(member))).status).toBe(403)
  }
  expect((await api().post('/api/admin/skills').set(auth(member)).send({ name: '不允許' })).status).toBe(403)
  expect((await api().post('/api/coaches/skill').send({ name: '不允許' })).status).toBe(404)
})

test('同一登入狀態授權、撤權與再授權，保留教練及課程紀錄', async () => {
  const member = await signupAndLogin(), student = await signupAndLogin()
  expect((await coach(member)).status).toBe(403)
  const grants = await Promise.all([assign(admin, member, ['coach']), assign(admin, member, ['coach'])])
  grants.forEach(expectSuccess)
  const id = grants[0].body.data.coach.id
  expect(grants[1].body.data.coach.id).toBe(id)
  expect((await profile(member)).body.data.user.roles).toEqual(['member', 'coach'])
  expect((await coach(member)).body.data.id).toBe(id)
  const course = await createCourse(member.token, (await createSkill()).id)
  const detail = '/api/admin/coaches/courses/' + course.id
  expectSuccess(await assign(admin, member, []))
  expect((await coach(member)).status).toBe(403)
  for (const path of [detail, '/api/admin/coaches/revenue?month=may', '/api/admin/coaches/courses']) {
    expect((await api().get(path).set(auth(member))).status).toBe(403)
  }
  for (const path of ['/api/upload', '/api/upload/confirm']) {
    expect((await api().post(path).set(auth(member)).send({})).status).toBe(403)
  }
  expect((await api().put(detail).set(auth(member)).send({})).status).toBe(403)
  expect((await api().get('/api/coaches/' + id)).status).toBeGreaterThanOrEqual(400)
  expectSuccess(await buyPackage(student.token, (await createCreditPackage()).id))
  expect((await bookCourse(student.token, course.id)).status).toBe(400)
  expectSuccess(await assign(admin, member, ['member', 'coach']))
  expect((await coach(member)).body.data.id).toBe(id)
  expectSuccess(await api().get(detail).set(auth(member)))
})

test('最高管理者不接受線上指派，管理員不能調整自己，錯誤資料不改權限', async () => {
  const target = await signupAndLogin()
  const me = (await api().get('/api/users/profile').set(admin)).body.data.user
  expect((await assign(admin, { userId: me.id }, [])).status).toBe(403)
  expect((await assign(admin, target, ['admin'])).status).toBe(403)
  for (const roles of [['coach', 'missing'], ['coach', 'coach'], null]) {
    expect((await assign(admin, target, roles)).status).toBe(400)
  }
  expect((await coach(target)).status).toBe(403)
})

test('可指派多個後台角色，助教只管教練資格，調整範圍後舊 token 立即受限', async () => {
  const staff = await signupAndLogin(), member = await signupAndLogin()
  const path = '/api/admin/permission/role'
  const role = { name: 'staff_' + rand(), cht_name: '助教' + rand(), ranges: [grantsByCode.admin_user_management] }
  const skills = { name: 'skills_' + rand(), cht_name: '編輯' + rand(), ranges: [grantsByCode.admin_skill_management] }
  expect((await api().post(path).set(admin).send({ ...role, ranges: [grantsByCode.admin_role_management] })).status).toBe(403)
  for (const item of [role, skills]) expectSuccess(await api().post(path).set(admin).send(item))
  expectSuccess(await assign(admin, staff, [role.name, skills.name]))
  const result = await api().get('/api/admin/users/list').set(auth(staff)).query({ q: member.email })
  expect(result.body.data.users).toEqual([{ id: member.userId, email: member.email, name: member.name, roles: ['member'] }])
  expectSuccess(await assign(auth(staff), member, ['coach']))
  expect((await assign(auth(staff), member, [role.name])).status).toBe(403)
  expect((await assign(auth(staff), staff, ['coach'])).status).toBe(403)
  expect((await api().put(path + '/' + role.name).set(auth(staff)).send(role)).status).toBe(403)
  expectSuccess(await api().put(path + '/' + role.name + '/ranges').set(admin).send({ ranges: [] }))
  expect((await assign(auth(staff), member, [])).status).toBe(403)
  expect(await permissions(staff)).toContain('admin_skill_management')
  expectSuccess(await assign(admin, staff, []))
  expect(await permissions(staff)).toEqual(['member_center'])
})

test('教練服務可逐項調整，既有會員的選單依據與 API 權限同步更新', async () => {
  const target = await signupAndLogin()
  const path = '/api/admin/permission/role/coach/ranges'
  const configure = ranges => api().put(path).set(admin).send({ ranges })
  const groups = (await api().get('/api/admin/permission/ranges').set(admin)).body.data
  const services = groups.find(group => group.name === 'coach_system').sub_ranges
  const ids = services.map(item => item.id)
  const courses = services.find(item => item.name === 'coach_courses').id
  const read = suffix => api().get('/api/admin/coaches/' + suffix).set(auth(target))
  expectSuccess(await assign(admin, target, ['coach']))
  try {
    expectSuccess(await configure([courses]))
    expect(await permissions(target)).toEqual(['member_center', 'coach_courses'])
    expectSuccess(await read('courses'))
    expect((await read('revenue?month=may')).status).toBe(403)
    expect((await coach(target)).status).toBe(403)
    expect((await api().put('/api/admin/coaches').set(auth(target)).send({})).status).toBe(403)
    expect((await api().post('/api/upload').set(auth(target)).send({})).status).toBe(403)
    expect((await configure([courses, grantsByCode.admin_user_management])).status).toBe(403)
    expect((await configure([99999])).status).toBe(400)
    expect((await configure([courses, courses])).status).toBe(400)
    expect((await api().put(path).set(auth(target)).send({ ranges: ids })).status).toBe(403)
    expectSuccess(await read('courses'))
    expectSuccess(await configure([]))
    expect((await read('courses')).status).toBe(403)
    expect((await api().post('/api/admin/coaches/courses').set(auth(target)).send({})).status).toBe(403)
    expectSuccess(await configure(ids.filter(id => id !== courses)))
    expectSuccess(await coach(target))
    expectSuccess(await read('revenue?month=may'))
    expect((await read('courses')).status).toBe(403)
  } finally { expectSuccess(await configure(ids)) }
})

test('自訂角色能授予部分教練服務，同一項授權保留至最後一個角色撤回', async () => {
  const target = await signupAndLogin()
  const path = '/api/admin/permission/role'
  const role = { name: 'coach_' + rand(), cht_name: '課程教練' + rand(), ranges: [grantsByCode.coach_courses] }
  expectSuccess(await api().post(path).set(admin).send(role))
  expectSuccess(await assign(admin, target, [role.name]))
  expect((await coach(target)).status).toBe(403)
  expectSuccess(await api().put(path + '/' + role.name + '/ranges').set(admin).send({ ranges: [grantsByCode.coach_profile, grantsByCode.coach_courses] }))
  const id = (await coach(target)).body.data.id
  expectSuccess(await assign(admin, target, [role.name, 'coach']))
  expect((await permissions(target)).filter(key => key === 'coach_profile')).toHaveLength(1)
  expectSuccess(await assign(admin, target, [role.name]))
  expect((await coach(target)).body.data.id).toBe(id)
  expectSuccess(await api().put(path + '/' + role.name).set(admin).send({ cht_name: '進階' + role.cht_name }))
  expectSuccess(await coach(target))
  expectSuccess(await assign(admin, target, []))
  expect((await coach(target)).status).toBe(403)
})

test('個人例外只影響指定教練，改掛角色須明確同意重設', async () => {
  const a = await signupAndLogin(), b = await signupAndLogin()
  const base = '/api/admin/users/' + a.userId
  const get = () => api().get(base + '/permissions').set(admin)
  const set = (ranges, actor = admin) => api().put(base + '/permission/ranges').set(actor).send({ ranges })
  const revenue = user => api().get('/api/admin/coaches/revenue?month=may').set(auth(user))
  expect((await set([grantsByCode.coach_profile])).status).toBe(403)
  for (const user of [a, b]) expectSuccess(await assign(admin, user, ['coach']))
  expect((await set([grantsByCode.coach_profile], auth(a))).status).toBe(403)
  expect((await set([grantsByCode.admin_role_management])).status).toBe(403)
  expectSuccess(await set([grantsByCode.coach_profile, grantsByCode.coach_courses, grantsByCode.admin_skill_management]))
  expect((await get()).body.data.roles).toContain('coach')
  expect((await get()).body.data.customized).toBe(true)
  expect((await get()).body.data.overrides).toEqual(expect.arrayContaining([
    { name: '課程分潤', allowed: false }, { name: '教練技能管理', allowed: true }
  ]))
  expect(await permissions(a)).toContain('admin_skill_management')
  expect((await revenue(a)).status).toBe(403)
  expectSuccess(await revenue(b))
  expect((await assign(admin, a, [])).status).toBe(409)
  expect((await revenue(a)).status).toBe(403)
  expectSuccess(await set([grantsByCode.coach_profile, grantsByCode.coach_courses, grantsByCode.coach_revenue]))
  expectSuccess(await revenue(a))
  expect((await get()).body.data.customized).toBeFalsy()
  expectSuccess(await set([]))
  expect((await coach(a)).status).toBe(403)
  expectSuccess(await api().put(base + '/permission/roles').set(admin).send({ roles: [], reset: true }))
  expect(await permissions(a)).toEqual(['member_center'])
  expectSuccess(await assign(admin, a, ['coach']))
  expectSuccess(await coach(a))
})

test('一般管理人員無法透過重新指派角色抹除使用者的個人設定', async () => {
  const staff = await signupAndLogin(), target = await signupAndLogin()
  const base = '/api/admin/users/' + target.userId
  const set = (user, ids) => api().put('/api/admin/users/' + user.userId + '/permission/ranges').set(admin).send({ ranges: ids })
  expectSuccess(await set(staff, [grantsByCode.admin_user_management]))
  expectSuccess(await set(target, [grantsByCode.admin_skill_management]))
  expect((await api().get(base + '/permissions').set(auth(staff))).status).toBe(403)
  expect((await api().put(base + '/permission/roles').set(auth(staff)).send({ roles: ['coach'], reset: true })).status).toBe(403)
  expect(await permissions(target)).toContain('admin_skill_management')
})

test('自訂角色失去全部教練服務後，個人加開的教練功能也不能單獨生效', async () => {
  const target = await signupAndLogin()
  const path = '/api/admin/permission/role'
  const role = { name: 'author_' + rand(), cht_name: '開課人員' + rand(), ranges: [grantsByCode.coach_courses] }
  expectSuccess(await api().post(path).set(admin).send(role))
  expectSuccess(await assign(admin, target, [role.name]))
  expectSuccess(await api().put('/api/admin/users/' + target.userId + '/permission/ranges').set(admin).send({ ranges: [grantsByCode.coach_profile, grantsByCode.coach_courses] }))
  expectSuccess(await coach(target))
  expectSuccess(await api().put(path + '/' + role.name + '/ranges').set(admin).send({ ranges: [] }))
  expect((await coach(target)).status).toBe(403)
  expect(await permissions(target)).toEqual(['member_center'])
})

test('先授權再驗證，拒絕格式錯誤的會員、角色與服務欄位', async () => {
  const member = await signupAndLogin()
  const url = '/api/admin/users/' + member.userId + '/permission/'
  const invalidRole = actor => api().put(url + 'roles').set(actor).send({ roles: ['coach'], reset: 'true' })
  expect((await invalidRole(auth(member))).status).toBe(403)
  expect((await invalidRole(admin)).status).toBe(400)
  expect((await api().put(url + 'ranges').set(admin).send({ ranges: [String(grantsByCode.admin_skill_management)] })).status).toBe(400)
  expect((await api().get('/api/admin/users/list?page=0').set(admin)).status).toBe(400)
  expect((await api().get('/api/admin/users/invalid/permissions').set(admin)).status).toBe(400)
  expect((await api().post('/api/admin/permission/role').set(admin).send({
    name: 'invalid name', cht_name: '不合法角色', ranges: []
  })).status).toBe(400)
  expect(await permissions(member)).toEqual(['member_center'])
})

test('教練表單僅接收允許欄位，錯誤技能 ID 或非 HTTPS 網址不會寫入', async () => {
  const member = await signupAndLogin()
  expectSuccess(await assign(admin, member, ['coach']))
  const skill = await createSkill()
  const profile = { experience_years: 1, description: '介紹', profile_image_url: 'https://example.com/p.png' }
  const save = body => api().put('/api/admin/coaches').set(auth(member)).send(body)
  expect((await save({ ...profile, skill_ids: [skill.id, 'bad'] })).status).toBe(400)
  expect((await save({ ...profile, skill_ids: [skill.id], profile_image_url: 'https-invalid' })).status).toBe(400)
  const saved = await save({ ...profile, skill_ids: [skill.id], id: 'ignored', experience_years: 0 })
  expectSuccess(saved)
  expect(saved.body.data.id).not.toBe('ignored')
  expect(saved.body.data.skill_ids).toEqual([skill.id])
})

test('更新教練資料時找不到技能，簡介與原有技能一起保留', async () => {
  const user = await signupAndLogin()
  expectSuccess(await assign(admin, user, ['coach']))
  const skill = await createSkill()
  const initial = {
    skill_ids: [skill.id], description: '原本的簡介', experience_years: 3,
    profile_image_url: 'https://example.com/coach.jpg'
  }
  const save = data => api().put('/api/admin/coaches').set(auth(user)).send(data)
  expectSuccess(await save(initial))
  const invalid = { ...initial, description: '不應寫入', skill_ids: [require('node:crypto').randomUUID()] }
  expect((await save(invalid)).status).toBe(400)
  expect((await coach(user)).body.data).toMatchObject(initial)
})
