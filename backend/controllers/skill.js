const { dataSource } = require('../db/data-source')
const logger = require('../utils/logger')('SkillController')

class SkillController {
  static async getAll (req, res, next) {
    try {
      const skill = await dataSource.getRepository('Skill').find({
        select: ['id', 'name']
      })
      res.status(200).json({
        status: 'success',
        data: skill
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async postSkill (req, res, next) {
    try {
      const { name } = req.input.body
      const skillRepo = dataSource.getRepository('Skill')
      const existSkill = await skillRepo.find({
        where: {
          name
        }
      })
      if (existSkill.length > 0) {
        res.status(409).json({
          status: 'failed',
          message: '資料重複'
        })
        return
      }
      const newSkill = await skillRepo.create({
        name
      })
      const result = await skillRepo.save(newSkill)
      res.status(200).json({
        status: 'success',
        data: result
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async delete (req, res, next) {
    try {
      const { skillId } = req.input.params
      const result = await dataSource.getRepository('Skill').delete(skillId)
      if (result.affected === 0) {
        res.status(400).json({
          status: 'failed',
          message: 'ID錯誤'
        })
        return
      }
      res.status(200).json({
        status: 'success',
        data: result
      })
      res.end()
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }
}
module.exports = SkillController
