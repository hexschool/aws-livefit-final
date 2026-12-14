// 在登入及權限檢查之後執行。只把 schema 明列的欄位交給 Controller。
module.exports = (schemas, message = '欄位未填寫正確') => (req, res, next) => {
  const input = {}
  for (const [source, schema] of Object.entries(schemas)) {
    const { error, value } = schema.validate(req[source] ?? {}, { stripUnknown: { objects: true } })
    if (error) return res.status(400).json({ status: 'failed', message })
    input[source] = value
  }
  req.input = input
  next()
}
