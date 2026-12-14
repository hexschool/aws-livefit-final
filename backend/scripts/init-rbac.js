// 只跑尚未套用的權限 Migration，不執行 TypeORM 自動同步。
const { dataSource } = require('../db/data-source')
const { initializeRbac } = require('../db/rbac')

async function main () {
  await dataSource.initialize()
  try {
    await initializeRbac(dataSource)
  } finally { await dataSource.destroy() }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
