const action = require('./action')
const skill = require('../services/skill')

module.exports = {
  getAll: action(() => skill.list()),
  postSkill: action(req => skill.create(req.input.body.name)),
  delete: action(req => skill.remove(req.input.params.skillId))
}
