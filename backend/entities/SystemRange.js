const { EntitySchema } = require('typeorm')

// 表單與授權關聯都使用本表的 ID。名稱從對應的群組、權限定義取得。
class SystemRange {
  get system () { return this.group.name }
  get name () { return this.permission.name }
  get cht_name () { return this.permission.cht_name }
}

module.exports = new EntitySchema({
  name: 'SystemRange',
  target: SystemRange,
  tableName: 'SYSTEM_RANGE',
  columns: {
    id: { type: 'integer', generated: 'increment', primary: true },
    system_id: { type: 'integer' },
    rbac_range_id: { type: 'integer' }
  },
  uniques: [{ columns: ['system_id', 'rbac_range_id'] }],
  relations: {
    group: { type: 'many-to-one', target: 'SystemList', nullable: false, joinColumn: { name: 'system_id' } },
    permission: { type: 'many-to-one', target: 'RbacRange', nullable: false, joinColumn: { name: 'rbac_range_id' } }
  }
})
