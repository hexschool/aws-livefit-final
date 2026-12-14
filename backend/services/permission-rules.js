const { isDeepStrictEqual } = require('node:util')
const repository = require('../repositories/permission')
const { accessFor, groupRanges } = require('./access')
const { hasAllowPermission } = require('./rbac')

const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
const editable = item => item.system !== 'user_system' && item.name !== 'admin_role_management'
const managesRoles = access => hasAllowPermission(access, 'admin_system', ['admin_role_management'])

function choices (all, allowed) {
  return groupRanges(all.filter(editable).filter(allowed), { includeHint: true })
}

function validateSet (values, valid) {
  if (!Array.isArray(values) || !values.every(valid) || new Set(values).size !== values.length) {
    fail(400, '請提供有效且不重複的權限或角色')
  }
}

function selectedRanges (all, ids) {
  validateSet(ids, Number.isSafeInteger)
  const wanted = new Set(ids)
  const ranges = all.filter(item => wanted.has(item.id))
  if (ranges.length !== ids.length) fail(400, '找不到指定的權限')
  if (!ranges.every(editable)) fail(403, '會員基本功能與最高管理者權限由系統保留')
  return ranges
}

// 取得交易鎖後再查一次，避免等待期間操作者已被撤權。只記錄服務或角色異動。
function changePermission (actor, required, execute) {
  return repository.transaction(async tx => {
    const current = await tx.user(actor.id)
    const access = current && accessFor(current)
    if (!hasAllowPermission(access, 'admin_system', [required])) fail(403, '沒有此操作的權限')
    const { result, action, targetType, targetKey, before, after } = await execute(tx, access)
    if (!isDeepStrictEqual(before, after)) {
      await tx.audit({
        actor_id: actor.id, action, target_type: targetType, target_key: targetKey,
        before_state: before, after_state: after
      })
    }
    return result
  })
}

module.exports = { choices, fail, editable, managesRoles, selectedRanges, validateSet, changePermission }
