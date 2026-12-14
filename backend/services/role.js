const repository = require('../repositories/permission')
const { groupRanges } = require('./access')
const { isCoachRange } = require('./coach-policy')
const { fail, choices, selectedRanges, changePermission } = require('./permission-rules')

const reserved = new Set(['member', 'coach', 'admin'])
const fixed = new Set(['member', 'admin'])

const allowedForRole = name => item => !fixed.has(name) && (name !== 'coach' || isCoachRange(item))

async function listRanges (name) {
  const all = await repository.ranges()
  return name === undefined ? groupRanges(all) : choices(all, allowedForRole(name))
}

function formatRole (role) {
  return { ...role, locked: fixed.has(role.name), ranges: groupRanges(role.ranges) }
}

async function listRoles () {
  return (await repository.roles()).map(formatRole)
}

function roleState (role) {
  if (!role) return null
  return {
    label: role.cht_name,
    description: role.description,
    ranges: role.ranges.map(item => item.name).sort()
  }
}

function editRole (actor, name, action, edit) {
  return changePermission(actor, 'admin_role_management', async tx => {
    const role = await tx.role(name)
    if (!role && action !== 'role.create') fail(404, '找不到角色')
    if (role && action === 'role.create') fail(409, '角色名稱或代碼已使用')
    const before = roleState(role)
    await edit(tx, role)
    const updated = await tx.role(name)
    return {
      result: formatRole(updated), action, targetType: 'role', targetKey: name,
      before, after: roleState(updated)
    }
  })
}

async function saveRole (actor, name, body, creating) {
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_-]{1,50}$/.test(name) || reserved.has(name.toLowerCase())) {
    fail(400, '請確認角色代碼，預設角色名稱無法變更')
  }
  const { cht_name: label, description = '' } = body
  if (typeof label !== 'string' || !label.trim() || label.trim().length > 50 ||
      typeof description !== 'string' || description.length > 200) fail(400, '請確認角色名稱與描述')
  const info = { name, cht_name: label.trim(), description: description.trim() }
  try {
    if (creating) {
      return await editRole(actor, name, 'role.create', async tx => {
        const ranges = selectedRanges(await tx.ranges(), body.ranges)
        await tx.createRole(info, ranges)
      })
    }
    if ('ranges' in body) fail(400, '請使用角色權限設定更新服務')
    return await editRole(actor, name, 'role.update', tx => tx.updateRole(info))
  } catch (error) {
    if (error.code === '23505') fail(409, '角色名稱或代碼已使用')
    throw error
  }
}

async function setRoleRanges (actor, name, ids) {
  if (fixed.has(name)) fail(403, '無法修改此系統角色')
  return editRole(actor, name, 'role.ranges', async (tx, role) => {
    const ranges = selectedRanges(await tx.ranges(), ids)
    // 助教能指派教練，這個角色不能夾帶後台權限。
    if (!ranges.every(allowedForRole(name))) fail(403, '教練角色僅能選擇教練服務')
    await tx.replaceRoleRanges(role, ranges)
  })
}

module.exports = { listRanges, listRoles, saveRole, setRoleRanges }
