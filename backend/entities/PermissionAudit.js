const { EntitySchema } = require('typeorm')

// 不關聯可被刪除的帳號或角色，保留異動當時的識別碼。
module.exports = new EntitySchema({
  name: 'PermissionAudit',
  tableName: 'PERMISSION_AUDIT',
  columns: {
    id: { primary: true, type: 'bigint', generated: 'increment' },
    actor_id: { type: 'uuid' },
    action: { type: 'varchar', length: 40 },
    target_type: { type: 'varchar', length: 12 },
    target_key: { type: 'varchar', length: 50 },
    before_state: { type: 'jsonb', nullable: true },
    after_state: { type: 'jsonb' },
    created_at: { type: 'timestamptz', createDate: true }
  },
  indices: [{ name: 'permission_audit_target', columns: ['target_type', 'target_key', 'id'] }]
})
