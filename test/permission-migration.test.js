const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { randomUUID } = require('node:crypto')
const { Client } = require('../backend/node_modules/pg')
const { BASE_URL } = require('./helpers')

const sql = file => readFileSync(join(__dirname, '../backend/db/migrations/sqls', file), 'utf8')
const schemaSql = sql('001-permission-schema.sql')
const catalogSql = sql('002-livefit-permissions.sql')

// 隔離於本機測試交易，不讀寫正式資料表，也不保留測試 schema。
async function sandbox (run) {
  if (BASE_URL !== 'http://localhost:3080') throw new Error('僅限本機測試環境')
  const db = new Client({ host: '127.0.0.1', port: 15439, user: 'livefit', password: 'local-only-demo', database: 'livefit' })
  await db.connect()
  try {
    const schema = 'test_rbac_' + randomUUID().replaceAll('-', '')
    await db.query(`BEGIN;
      CREATE SCHEMA "${schema}";
      SET LOCAL search_path TO "${schema}";
      CREATE TABLE "USER" (id uuid PRIMARY KEY, role varchar(20));
      CREATE TABLE "COACH" (user_id uuid PRIMARY KEY);`)
    await run(db)
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
}

test('課程原版升級，以代碼連結群組，只把舊教練轉成教練角色', async () => {
  await sandbox(async db => {
    await db.query('INSERT INTO "USER" VALUES ($1, $2), ($3, $4)', [randomUUID(), 'USER', randomUUID(), 'COACH'])
    await db.query(schemaSql)
    await db.query(catalogSql)
    const roles = await db.query('SELECT role_name FROM "USER_ROLE" ORDER BY role_name')
    expect(roles.rows.map(item => item.role_name)).toEqual(['coach', 'member', 'member'])
    const services = await db.query(`SELECT s.name, r.name AS code FROM "SYSTEM_RANGE" sr
      JOIN "SYSTEM_LIST" s ON sr.system_id = s.id JOIN "RBAC_RANGE" r ON sr.rbac_range_id = r.id
      WHERE r.name = 'coach_courses'`)
    expect(services.rows).toEqual([{ name: 'coach_system', code: 'coach_courses' }])
  })
})

test('升級時保留既有關聯 ID、角色與個人例外，新功能只登記不自動授權', async () => {
  await sandbox(async db => {
    await db.query(`CREATE TABLE "SYSTEM_RANGE" (id integer PRIMARY KEY, system varchar(50), name varchar(50) UNIQUE, cht_name varchar(80));
      INSERT INTO "SYSTEM_RANGE" VALUES (91, 'coach_system', 'coach_profile', '教練資料');
      CREATE TABLE "ROLE" (name varchar(50) PRIMARY KEY, cht_name varchar(50), description varchar(200));
      INSERT INTO "ROLE" VALUES ('coach','教練','教練');
      CREATE TABLE "ROLE_RANGE" (role_name varchar(50), range_id integer REFERENCES "SYSTEM_RANGE"(id));
      INSERT INTO "ROLE_RANGE" VALUES ('coach',91);
      CREATE TABLE "USER_RANGE" (user_id uuid, range_id integer REFERENCES "SYSTEM_RANGE"(id), allowed boolean);
      INSERT INTO "USER_RANGE" VALUES (gen_random_uuid(),91,false)`)
    await db.query(schemaSql)
    await db.query(catalogSql)
    const link = await db.query(`SELECT sr.id, r.name, ur.allowed FROM "ROLE_RANGE" rr
      JOIN "USER_RANGE" ur ON ur.range_id = rr.range_id JOIN "SYSTEM_RANGE" sr ON sr.id = rr.range_id
      JOIN "RBAC_RANGE" r ON r.id = sr.rbac_range_id`)
    expect(link.rows).toEqual([{ id: 91, name: 'coach_profile', allowed: false }])
    const result = await db.query(`INSERT INTO "RBAC_RANGE" (name, cht_name) VALUES ('coach_attendance','學員點名');
      INSERT INTO "SYSTEM_RANGE" (system_id, rbac_range_id)
      SELECT s.id, r.id FROM "SYSTEM_LIST" s CROSS JOIN "RBAC_RANGE" r
      WHERE s.name='coach_system' AND r.name='coach_attendance' RETURNING id`)
    expect(result[1].rows[0].id).toBeGreaterThan(91)
    expect((await db.query('SELECT range_id FROM "ROLE_RANGE"')).rows).toEqual([{ range_id: 91 }])
  })
})
