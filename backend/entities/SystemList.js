const { EntitySchema } = require('typeorm')

module.exports = new EntitySchema({
  name: 'SystemList',
  tableName: 'SYSTEM_LIST',
  columns: {
    id: { type: 'integer', generated: 'increment', primary: true },
    name: { type: 'varchar', length: 50, unique: true },
    cht_name: { type: 'varchar', length: 80 }
  }
})
