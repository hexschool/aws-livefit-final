const { loadRangeIds } = require('./range-ids')
let grantsByCode
const { Client } = require('../backend/node_modules/pg')
const jwt = require('jsonwebtoken')
const { api, BASE_URL, adminAuth, expectSuccess, signupAndLogin, rand, login } = require('./helpers')
let admin, actorId, db

beforeAll(async () => {
  if (BASE_URL !== 'http://localhost:3080') throw new Error('權限紀錄測試僅用本機 Compose')
  admin = await adminAuth()
  grantsByCode = await loadRangeIds(admin)
  actorId = jwt.decode(admin.Authorization.split(' ')[1]).id
  db = new Client({ host: '127.0.0.1', port: 15439, user: 'livefit', password: 'local-only-demo', database: 'livefit' })
  await db.connect()
})
afterAll(async () => { if (db) await db.end() })

async function history (type, target) {
  const { rows } = await db.query(
    'SELECT actor_id, action, before_state, after_state FROM "PERMISSION_AUDIT" WHERE target_type = $1 AND target_key = $2 ORDER BY id',
    [type, target]
  )
  return rows
}

test('個人例外和確認重設各留一筆，重複儲存與拒絕的請求不記為異動', async () => {
  const user = await signupAndLogin()
  const base = '/api/admin/users/' + user.userId + '/permission/'
  const set = ranges => api().put(base + 'ranges').set(admin).send({ ranges })
  const assign = reset => api().put(base + 'roles').set(admin).send({ roles: ['coach'], reset })
  expectSuccess(await set([grantsByCode.admin_skill_management]))
  expectSuccess(await set([grantsByCode.admin_skill_management]))
  expect((await set([grantsByCode.admin_role_management])).status).toBe(403)
  expect((await assign(false)).status).toBe(409)
  expectSuccess(await assign(true))
  const plain = { roles: ['member'], overrides: [] }
  const custom = { roles: ['member'], overrides: [{ name: 'admin_skill_management', allowed: true }] }
  expect(await history('user', user.userId)).toEqual([
    { actor_id: actorId, action: 'user.ranges', before_state: plain, after_state: custom },
    { actor_id: actorId, action: 'user.roles', before_state: custom, after_state: { roles: ['coach', 'member'], overrides: [] } }
  ])
})

test('角色建立、名稱修改、服務異動都有前後值，保留功能不可勾選', async () => {
  const base = '/api/admin/permission/role'
  const role = { name: 'aud_' + rand(), cht_name: '紀錄測試' + rand(), ranges: [grantsByCode.coach_profile] }
  expectSuccess(await api().post(base).set(admin).send(role))
  const url = base + '/' + role.name
  expectSuccess(await api().put(url).set(admin).send({ cht_name: role.cht_name + '編輯' }))
  expectSuccess(await api().put(url + '/ranges').set(admin).send({ ranges: [grantsByCode.coach_courses] }))
  const rows = await history('role', role.name)
  expect(rows.map(row => row.action)).toEqual(['role.create', 'role.update', 'role.ranges'])
  expect(rows[0].before_state).toBeNull()
  expect(rows[0].after_state).toEqual(rows[1].before_state)
  expect(rows[1].after_state).toEqual(rows[2].before_state)
  expect(rows[2].after_state.ranges).toEqual(['coach_courses'])
  const catalog = await api().get('/api/admin/permission/ranges?role=coach').set(admin)
  expect(catalog.body.data.map(group => group.name)).toEqual(['coach_system'])
  const user = await signupAndLogin()
  const personal = await api().get('/api/admin/users/' + user.userId + '/permissions').set(admin)
  expect(personal.body.data.choices.flatMap(group => group.sub_ranges.map(item => item.name)).sort())
    .toEqual(['admin_skill_management', 'admin_user_management'])
})

test('舊欄位保持 USER，登入、個人資料與公開頁照目前權限顯示', async () => {
  const user = await signupAndLogin()
  const update = roles => api().put('/api/admin/users/' + user.userId + '/permission/roles').set(admin).send({ roles })
  const granted = await update(['coach'])
  expectSuccess(granted)
  const id = granted.body.data.coach.id
  const { rows } = await db.query('SELECT role FROM "USER" WHERE id=$1', [user.userId])
  expect(rows[0].role).toBe('USER')
  const { token } = await login(user.email, user.password)
  expect(jwt.decode(token).role).toBe('COACH')
  expectSuccess(await api().get('/api/coaches/' + id))
  expectSuccess(await update([]))
  const result = await api().get('/api/users/profile').set('Authorization', 'Bearer ' + token)
  expect(result.body.data.user.role).toBe('USER')
  expect((await api().get('/api/coaches/' + id)).status).toBe(400)
})
