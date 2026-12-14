const repository = require('../repositories/coach')
const photos = require('./photos')
const fail = require('../utils/fail')

async function formatProfile (coach) {
  if (!coach) fail(400, '教練不存在')
  const { CoachLinkSkill, ...profile } = coach
  return {
    ...profile,
    profile_image_url: await photos.imageUrl(profile.profile_image_key, profile.profile_image_url),
    skill_ids: CoachLinkSkill.map(link => link.skill_id)
  }
}

async function getProfile (userId) {
  return formatProfile(await repository.profile(userId))
}

async function withValidSkill (write) {
  try {
    return await write()
  } catch (error) {
    if (error.code === '23503' && ['courses_skill_id_fk', 'coach_link_skill_skill_id_fk'].includes(error.constraint)) {
      fail(400, '找不到指定的教練技能')
    }
    throw error
  }
}

async function updateProfile (userId, input) {
  const { skill_ids: skills, profile_image_key: key, profile_image_url: url, ...fields } = input
  if (key) await photos.validatePhoto(key, userId)
  const coach = await withValidSkill(() => repository.updateProfile(userId, {
    ...fields, profile_image_key: key || null, profile_image_url: key ? null : url
  }, skills))
  return formatProfile(coach)
}

async function createCourse (userId, input) {
  const course = await withValidSkill(() => repository.createCourse(userId, input))
  return { course }
}

async function updateCourse (userId, courseId, input) {
  const course = await withValidSkill(() => repository.updateCourse(userId, courseId, input))
  if (!course) fail(400, '課程不存在')
  return { course }
}

async function courseDetail (userId, courseId) {
  const found = await repository.courseDetail(userId, courseId)
  if (!found) fail(400, '課程不存在')
  const { Skill, ...course } = found
  return { ...course, skill_name: Skill.name, skill_id: Skill.id }
}

async function listCourses (userId) {
  const courses = await repository.listCourses(userId)
  if (!courses.length) return []
  const counts = await repository.participantCounts(courses.map(course => course.id))
  const participants = new Map(counts.map(row => [row.course_id, row.count]))
  const now = new Date()
  return courses.map(course => {
    const status = course.end_at < now ? '已結束' : course.start_at < now ? '進行中' : '尚未開始'
    return { ...course, status, participants: participants.get(course.id) || 0 }
  })
}

async function revenue (userId, monthIndex) {
  // 依伺服器當年、報名建立時間統計。月底用下個月的起點作為不含的上界。
  const year = new Date().getFullYear()
  const bookings = await repository.monthlyBookings(userId, new Date(year, monthIndex, 1), new Date(year, monthIndex + 1, 1))
  const count = Number(bookings.count)
  const totals = count ? await repository.creditTotals() : null
  const perCredit = Number(totals?.credits) > 0 ? totals.price / totals.credits : 0
  return { total: { revenue: Math.floor(count * perCredit), participants: Number(bookings.participants), course_count: count } }
}

module.exports = { getProfile, updateProfile, createCourse, updateCourse, courseDetail, listCourses, revenue }
