const { readFileSync } = require('node:fs')
const { join } = require('node:path')

module.exports = class PermissionSchema1797206400000 {
  async up (runner) {
    await runner.query(readFileSync(join(__dirname, 'sqls/001-permission-schema.sql'), 'utf8'))
  }

  async down () {
    throw new Error('權限資料不可自動移除，請從升級前的備份還原')
  }
}
