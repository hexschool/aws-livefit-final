const { EntitySchema } = require('typeorm')

module.exports = new EntitySchema({
  name: 'RbacRange',
  tableName: 'RBAC_RANGE',
  columns: {
    id: { type: 'integer', generated: 'increment', primary: true },
    name: { type: 'varchar', length: 50, unique: true },
    cht_name: { type: 'varchar', length: 80 },
    hint: { type: 'varchar', length: 200, default: '' }
  }
})
