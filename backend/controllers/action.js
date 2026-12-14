module.exports = function action (handler, status = 200) {
  return async (req, res, next) => {
    try {
      const data = await handler(req)
      res.status(status).json({ status: 'success', data })
    } catch (error) { next(error) }
  }
}
