// 正式環境只從初始化或升級指令執行。本機遇到舊表，先保留既有授權再同步結構。
async function initializeRbac (db) {
  await db.runMigrations({ transaction: 'all' })
}

async function prepareLocalDatabase (db) {
  const [row] = await db.query(`SELECT to_regclass('"USER"') AS users`)
  if (!row.users) await db.synchronize()
  await initializeRbac(db)
  if (row.users) await db.synchronize()
}

module.exports = { initializeRbac, prepareLocalDatabase }
