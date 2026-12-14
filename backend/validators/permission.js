const Joi = require('joi')
const validate = require('../middlewares/validate')

const roleName = Joi.string().pattern(/^[a-zA-Z0-9_-]{1,50}$/)
const userId = Joi.string().guid({ separator: '-' }).lowercase()
const user = Joi.object({ userId: userId.required() })
const role = Joi.object({ name: roleName.required() })
const ranges = Joi.array().items(Joi.number().integer().positive().strict()).unique().required()
const services = Joi.object({ ranges })
const roleInfo = {
  cht_name: Joi.string().trim().max(50).required(),
  description: Joi.string().trim().allow('').max(200).default('')
}

// 分頁保留 PostgreSQL bigint 的字串精度。
const before = Joi.string().pattern(/^[1-9]\d{0,18}$/).custom((id, helpers) =>
  BigInt(id) <= 9223372036854775807n ? id : helpers.error('any.invalid'))

module.exports = {
  history: validate({
    query: Joi.object({
      type: Joi.string().valid('user', 'role').required(),
      target: Joi.when('type', { is: 'user', then: userId.length(36).required(), otherwise: roleName.required() }),
      before
    })
  }, '請確認查詢對象與分頁編號'),
  listUsers: validate({
    query: Joi.object({
      q: Joi.string().max(320).allow('').default(''),
      page: Joi.string().pattern(/^[1-9]\d{0,5}$/).default('1')
    })
  }, '無效的搜尋條件'),
  listRanges: validate({ query: Joi.object({ role: roleName.allow('') }) }),
  createRole: validate({ body: Joi.object({ ...roleInfo, name: roleName.required(), ranges }) }, '請確認角色代碼、名稱、描述與服務'),
  updateRole: validate({
    params: role,
    body: Joi.object({ ...roleInfo, ranges: Joi.forbidden() })
  }, '請確認角色名稱與描述，服務請在權限設定更新'),
  setRoleRanges: validate({ params: role, body: services }),
  user: validate({ params: user }, '會員編號錯誤'),
  setUserRanges: validate({ params: user, body: services }),
  setUserRoles: validate({
    params: user,
    body: Joi.object({
      roles: Joi.array().items(roleName).unique().required(),
      reset: Joi.boolean().strict().default(false)
    })
  }, '請提供有效且不重複的角色，並確認重設選項')
}
