const { dataSource } = require('../db/data-source')
const skills = dataSource.getRepository('Skill')

module.exports = {
  list: () => skills.find({ select: ['id', 'name'] }),
  create: name => skills.save(skills.create({ name })),
  remove: id => skills.delete({ id })
}
