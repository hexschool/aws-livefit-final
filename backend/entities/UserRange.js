const { EntitySchema } = require('typeorm')

// 只記錄和角色聯集不同的允許或拒絕，其餘服務繼續跟隨角色。
module.exports = new EntitySchema({
  name: 'UserRange',
  tableName: 'USER_RANGE',
  columns: {
    user_id: { primary: true, type: 'uuid' },
    range_id: { primary: true, type: 'integer' },
    allowed: { type: 'boolean' }
  },
  relations: {
    user: { type: 'many-to-one', target: 'User', joinColumn: { name: 'user_id' }, onDelete: 'CASCADE' },
    range: { type: 'many-to-one', target: 'SystemRange', joinColumn: { name: 'range_id' }, onDelete: 'CASCADE' }
  }
})
