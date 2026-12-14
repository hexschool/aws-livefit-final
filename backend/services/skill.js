const repository = require('../repositories/skill')
const fail = require('../utils/fail')

async function create (name) {
  try {
    return await repository.create(name)
  } catch (error) {
    if (error.code === '23505') fail(409, '資料重複')
    throw error
  }
}

async function remove (id) {
  try {
    const result = await repository.remove(id)
    if (!result.affected) fail(400, 'ID錯誤')
    return result
  } catch (error) {
    if (error.code === '23503') fail(409, '仍有教練或課程使用這項技能')
    throw error
  }
}

module.exports = { list: repository.list, create, remove }
