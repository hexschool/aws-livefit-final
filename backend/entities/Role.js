const { EntitySchema } = require('typeorm')

module.exports = new EntitySchema({
  name: 'Role',
  tableName: 'ROLE',
  columns: {
    name: { primary: true, type: 'varchar', length: 50 },
    cht_name: { type: 'varchar', length: 50, unique: true },
    description: { type: 'varchar', length: 200 }
  },
  relations: {
    ranges: {
      type: 'many-to-many',
      target: 'SystemRange',
      joinTable: {
        name: 'ROLE_RANGE',
        joinColumn: { name: 'role_name', referencedColumnName: 'name' },
        inverseJoinColumn: { name: 'range_id', referencedColumnName: 'id' }
      }
    }
  }
})
