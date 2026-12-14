const { EntitySchema } = require('typeorm')

module.exports = new EntitySchema({
  name: 'User',
  tableName: 'USER',
  relations: {
    Coach: { type: 'one-to-one', target: 'Coach', inverseSide: 'User' },
    overrides: { type: 'one-to-many', target: 'UserRange', inverseSide: 'user' },
    roles: {
      type: 'many-to-many',
      target: 'Role',
      joinTable: {
        name: 'USER_ROLE',
        joinColumn: { name: 'user_id', referencedColumnName: 'id' },
        inverseJoinColumn: { name: 'role_name', referencedColumnName: 'name' }
      }
    }
  },
  columns: {
    id: {
      primary: true,
      type: 'uuid',
      generated: 'uuid'
    },
    name: {
      type: 'varchar',
      length: 50,
      nullable: false
    },
    email: {
      type: 'varchar',
      length: 320,
      nullable: false,
      unique: true
    },
    legacyRole: {
      name: 'role',
      select: false,
      insert: false,
      update: false,
      default: 'USER',
      type: 'varchar',
      length: 20,
      nullable: false
    },
    password: {
      type: 'varchar',
      length: 72,
      nullable: false,
      select: false
    },
    created_at: {
      type: 'timestamp',
      createDate: true,
      nullable: false
    },
    updated_at: {
      type: 'timestamp',
      updateDate: true,
      nullable: false
    }
  }
})
