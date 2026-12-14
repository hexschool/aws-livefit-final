const { dataSource } = require('../db/data-source')

function profile (userId, manager = dataSource.manager) {
  return manager.findOne('Coach', {
    where: { user_id: userId },
    select: {
      id: true, experience_years: true, description: true,
      profile_image_key: true, profile_image_url: true, CoachLinkSkill: { skill_id: true }
    },
    relations: { CoachLinkSkill: true }
  })
}

function updateProfile (userId, fields, skillIds) {
  // 先更新教練這一列，讓同一人的兩次編輯依序替換技能。
  return dataSource.transaction(async manager => {
    const update = await manager.update('Coach', { user_id: userId }, fields)
    if (!update.affected) return null
    const coach = await manager.findOne('Coach', { select: { id: true }, where: { user_id: userId } })
    await manager.delete('CoachLinkSkill', { coach_id: coach.id })
    await manager.insert('CoachLinkSkill', skillIds.map(skillId => ({ coach_id: coach.id, skill_id: skillId })))
    return profile(userId, manager)
  })
}

const courses = dataSource.getRepository('Course')
const bookings = dataSource.getRepository('CourseBooking')

async function createCourse (userId, fields) {
  const course = await courses.save(courses.create({ ...fields, user_id: userId }))
  return courses.findOneBy({ id: course.id, user_id: userId })
}

async function updateCourse (userId, courseId, fields) {
  const where = { id: courseId, user_id: userId }
  const result = await courses.update(where, fields)
  return result.affected ? courses.findOneBy(where) : null
}

function courseDetail (userId, courseId) {
  return courses.findOne({
    where: { id: courseId, user_id: userId },
    select: {
      id: true, name: true, description: true, start_at: true, end_at: true,
      max_participants: true, meeting_url: true, Skill: { id: true, name: true }
    },
    relations: { Skill: true }
  })
}

function listCourses (userId) {
  return courses.find({
    select: ['id', 'name', 'start_at', 'end_at', 'max_participants', 'meeting_url'],
    where: { user_id: userId }
  })
}

function participantCounts (courseIds) {
  return bookings.createQueryBuilder('booking')
    .select('booking.course_id', 'course_id')
    .addSelect('COUNT(*)', 'count')
    .where('booking.course_id IN (:...courseIds)', { courseIds })
    .andWhere('booking.cancelled_at IS NULL')
    .groupBy('booking.course_id')
    .getRawMany()
}

function monthlyBookings (userId, start, end) {
  return bookings.createQueryBuilder('booking')
    .innerJoin('booking.Course', 'course')
    .select('COUNT(*)', 'count')
    .addSelect('COUNT(DISTINCT booking.user_id)', 'participants')
    .where('course.user_id = :userId', { userId })
    .andWhere('booking.cancelled_at IS NULL')
    .andWhere('booking.created_at >= :start AND booking.created_at < :end', { start, end })
    .getRawOne()
}

function creditTotals () {
  return dataSource.getRepository('CreditPackage').createQueryBuilder('package')
    .select('SUM(credit_amount)', 'credits')
    .addSelect('SUM(price)', 'price')
    .getRawOne()
}

module.exports = {
  profile, updateProfile, createCourse, updateCourse, courseDetail, listCourses,
  participantCounts, monthlyBookings, creditTotals
}
