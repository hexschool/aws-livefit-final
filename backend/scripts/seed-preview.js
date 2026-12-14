// 手動執行，僅限本機 Docker Compose。遇到既有帳號不接管，也不修改密碼或角色。
const bcrypt = require('bcrypt')
const { dataSource } = require('../db/data-source')

async function main () {
  if (process.env.NODE_ENV !== 'development' || dataSource.options.host !== 'postgres' ||
      process.env.AWS_ENDPOINT_URL !== 'http://moto:5000') throw new Error('只允許本機預覽環境')
  dataSource.setOptions({ synchronize: false })
  await dataSource.initialize()
  try {
    await dataSource.transaction(async manager => {
      const users = manager.getRepository('User')
      for (const [name, email, roles] of [
        ['平台管理員', 'admin@example.test', [{ name: 'member' }, { name: 'admin' }]],
        ['林小宇', 'member@example.test', [{ name: 'member' }]]
      ]) {
        const existing = await users.findOne({ where: { email }, relations: { roles: true } })
        if (existing) {
          if (roles.some(role => role.name === 'admin') && !existing.roles.some(role => role.name === 'admin')) {
            throw new Error('相同信箱已由其他會員使用，停止建立測試管理員')
          }
          continue
        }
        const password = await bcrypt.hash('LiveFit2026', 10)
        await users.save(users.create({ name, email, password, roles }))
      }
    })
    console.log('本機管理員與會員已準備好')
  } finally { await dataSource.destroy() }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
