const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { syncCoachProfiles } = require('../coach-access')

module.exports = class LiveFitPermissions1797206401000 {
  async up (runner) {
    await runner.query(readFileSync(join(__dirname, 'sqls/002-livefit-permissions.sql'), 'utf8'))
    await syncCoachProfiles(runner.manager)
  }

  async down () {
    throw new Error('保留既有角色與個人設定，請建立新的修正 Migration')
  }
}
