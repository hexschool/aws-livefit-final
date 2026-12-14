const photos = require('../services/photos')
const dayjs = require('dayjs')
const utc = require('dayjs/plugin/utc')

const { dataSource } = require('../db/data-source')
const logger = require('../utils/logger')('AdminController')

dayjs.extend(utc)
class AdminController {
  static async postCourse (req, res, next) {
    try {
      const { id } = req.user
      const userRepository = dataSource.getRepository('User')
      const existingUser = await userRepository.findOne({
        select: ['id', 'name'],
        where: { id }
      })
      if (!existingUser) {
        logger.warn('使用者不存在')
        res.status(400).json({
          status: 'failed',
          message: '使用者不存在'
        })
        return
      }
      const courseRepo = dataSource.getRepository('Course')
      const newCourse = courseRepo.create({ ...req.input.body, user_id: id })
      const savedCourse = await courseRepo.save(newCourse)
      const course = await courseRepo.findOne({
        where: { id: savedCourse.id }
      })
      res.status(201).json({
        status: 'success',
        data: {
          course
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async getCoachRevenue (req, res, next) {
    try {
      const { id } = req.user
      const { month } = req.input.query
      const courseRepo = dataSource.getRepository('Course')
      const courses = await courseRepo.find({
        select: ['id'],
        where: { user_id: id }
      })
      const courseIds = courses.map(course => course.id)
      if (courseIds.length === 0) {
        res.status(200).json({
          status: 'success',
          data: {
            total: {
              revenue: 0,
              participants: 0,
              course_count: 0
            }
          }
        })
        return
      }
      const courseBookingRepo = dataSource.getRepository('CourseBooking')
      const year = new Date().getFullYear()
      const calculateStartAt = dayjs(`${year}-${month}-01`).startOf('month').toISOString()
      const calculateEndAt = dayjs(`${year}-${month}-01`).endOf('month').toISOString()
      const courseCount = await courseBookingRepo.createQueryBuilder('course_booking')
        .select('COUNT(*)', 'count')
        .where('course_id IN (:...ids)', { ids: courseIds })
        .andWhere('cancelled_at IS NULL')
        .andWhere('created_at >= :startDate', { startDate: calculateStartAt })
        .andWhere('created_at <= :endDate', { endDate: calculateEndAt })
        .getRawOne()
      const participants = await courseBookingRepo.createQueryBuilder('course_booking')
        .select('COUNT(DISTINCT(user_id))', 'count')
        .where('course_id IN (:...ids)', { ids: courseIds })
        .andWhere('cancelled_at IS NULL')
        .andWhere('created_at >= :startDate', { startDate: calculateStartAt })
        .andWhere('created_at <= :endDate', { endDate: calculateEndAt })
        .getRawOne()
      const totalCreditPackage = await dataSource.getRepository('CreditPackage').createQueryBuilder('credit_package')
        .select('SUM(credit_amount)', 'total_credit_amount')
        .addSelect('SUM(price)', 'total_price')
        .getRawOne()
      const perCreditPrice = totalCreditPackage.total_price / totalCreditPackage.total_credit_amount
      const totalRevenue = courseCount.count * perCreditPrice
      res.status(200).json({
        status: 'success',
        data: {
          total: {
            revenue: Math.floor(totalRevenue),
            participants: parseInt(participants.count, 10),
            course_count: parseInt(courseCount.count, 10)
          }
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async getCoachCourses (req, res, next) {
    try {
      const { id } = req.user
      const courses = await dataSource.getRepository('Course').find({
        select: {
          id: true,
          name: true,
          start_at: true,
          end_at: true,
          max_participants: true,
          meeting_url: true
        },
        where: {
          user_id: id
        }
      })
      if (courses.length === 0) {
        res.status(200).json({
          status: 'success',
          data: []
        })
        return
      }
      const courseIds = courses.map((course) => course.id)
      const coursesParticipant = await dataSource.getRepository('CourseBooking')
        .createQueryBuilder('course_booking')
        .select('course_id')
        .addSelect('COUNT(course_id)', 'count')
        .where('course_id IN (:...courseIds)', { courseIds })
        .andWhere('cancelled_at is null')
        .groupBy('course_id')
        .getRawMany()
      logger.info(`coursesParticipant: ${JSON.stringify(coursesParticipant, null, 1)}`)
      const now = new Date()
      res.status(200).json({
        status: 'success',
        data: courses.map((course) => {
          const startAt = new Date(course.start_at)
          const endAt = new Date(course.end_at)
          let status = '尚未開始'
          if (startAt < now) {
            status = '進行中'
            if (endAt < now) {
              status = '已結束'
            }
          }
          const courseParticipant = coursesParticipant.find((courseParticipant) => courseParticipant.course_id === course.id)
          return {
            id: course.id,
            name: course.name,
            status,
            start_at: course.start_at,
            end_at: course.end_at,
            max_participants: course.max_participants,
            meeting_url: course.meeting_url,
            participants: courseParticipant ? courseParticipant.count : 0
          }
        })
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async getCoachCourseDetail (req, res, next) {
    try {
      const { id } = req.user
      const { courseId } = req.input.params
      const course = await dataSource.getRepository('Course').findOne({
        select: {
          id: true,
          name: true,
          description: true,
          start_at: true,
          end_at: true,
          max_participants: true,
          meeting_url: true,
          Skill: {
            id: true,
            name: true
          }
        },
        where: {
          id: courseId,
          user_id: id
        },
        relations: {
          Skill: true
        }
      })
      if (!course) {
        logger.warn('課程不存在')
        res.status(400).json({
          status: 'failed',
          message: '課程不存在'
        })
        return
      }
      res.status(200).json({
        status: 'success',
        data: {
          id: course.id,
          name: course.name,
          description: course.description,
          start_at: course.start_at,
          end_at: course.end_at,
          max_participants: course.max_participants,
          skill_name: course.Skill.name,
          skill_id: course.Skill.id,
          meeting_url: course.meeting_url
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async putCoachCourseDetail (req, res, next) {
    try {
      const { id } = req.user
      const { courseId } = req.input.params
      const courseRepo = dataSource.getRepository('Course')
      const existingCourse = await courseRepo.findOne({
        where: { id: courseId, user_id: id }
      })
      if (!existingCourse) {
        logger.warn('課程不存在')
        res.status(400).json({
          status: 'failed',
          message: '課程不存在'
        })
        return
      }
      const updateCourse = await courseRepo.update({ user_id: id, id: courseId }, req.input.body)
      if (updateCourse.affected === 0) {
        logger.warn('更新課程失敗')
        res.status(400).json({
          status: 'failed',
          message: '更新課程失敗'
        })
        return
      }
      const savedCourse = await courseRepo.findOne({
        where: { id: courseId }
      })
      res.status(200).json({
        status: 'success',
        data: {
          course: savedCourse
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async putCoachProfile (req, res, next) {
    try {
      const { id } = req.user
      const profileImageKey = req.input.body.profile_image_key || null
      if (profileImageKey) await photos.validatePhoto(profileImageKey, id)
      const {
        experience_years: experienceYears,
        description,
        profile_image_url: profileImageUrl = null,
        skill_ids: skillIds
      } = req.input.body
      const coachRepo = dataSource.getRepository('Coach')
      const coach = await coachRepo.findOne({
        select: ['id'],
        where: { user_id: id }
      })
      await coachRepo.update({
        id: coach.id
      }, {
        experience_years: experienceYears,
        description,
        profile_image_key: profileImageKey,
        profile_image_url: profileImageKey ? null : profileImageUrl
      })
      const coachLinkSkillRepo = dataSource.getRepository('CoachLinkSkill')
      const newCoachLinkSkill = skillIds.map(skill => ({
        coach_id: coach.id,
        skill_id: skill
      }))
      await coachLinkSkillRepo.delete({ coach_id: coach.id })
      const insert = await coachLinkSkillRepo.insert(newCoachLinkSkill)
      logger.info(`newCoachLinkSkill: ${JSON.stringify(newCoachLinkSkill, null, 1)}`)
      logger.info(`insert: ${JSON.stringify(insert, null, 1)}`)
      const result = await coachRepo.find({
        select: {
          id: true,
          experience_years: true,
          description: true,
          profile_image_key: true,
          profile_image_url: true,
          CoachLinkSkill: {
            skill_id: true
          }
        },
        where: { id: coach.id },
        relations: {
          CoachLinkSkill: true
        }
      })
      logger.info(`result: ${JSON.stringify(result, null, 1)}`)
      res.status(200).json({
        status: 'success',
        data: {
          id: result[0].id,
          experience_years: result[0].experience_years,
          description: result[0].description,
          profile_image_key: result[0].profile_image_key,
          profile_image_url: await photos.imageUrl(result[0].profile_image_key, result[0].profile_image_url),
          skill_ids: result[0].CoachLinkSkill.map(skill => skill.skill_id)
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }

  static async getCoachProfile (req, res, next) {
    try {
      const { id } = req.user
      const coachRepo = dataSource.getRepository('Coach')
      const coach = await coachRepo.findOne({
        select: ['id', 'experience_years', 'description', 'profile_image_key', 'profile_image_url'],
        where: { user_id: id }
      })
      const coachSkill = await dataSource.getRepository('CoachLinkSkill').find({
        select: {
          skill_id: true
        },
        where: { coach_id: coach.id }
      })
      logger.info(`coachSkill: ${JSON.stringify(coachSkill, null, 1)}`)
      res.status(200).json({
        status: 'success',
        data: {
          id: coach.id,
          experience_years: coach.experience_years,
          description: coach.description,
          profile_image_key: coach.profile_image_key,
          profile_image_url: await photos.imageUrl(coach.profile_image_key, coach.profile_image_url),
          skill_ids: coachSkill.length > 0 ? coachSkill.map(({ skill_id: skillId }) => skillId) : []
        }
      })
    } catch (error) {
      logger.error(error)
      next(error)
    }
  }
}
module.exports = AdminController
