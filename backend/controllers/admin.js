const action = require('./action')
const coach = require('../services/coach')

module.exports = {
  postCourse: action(req => coach.createCourse(req.user.id, req.input.body), 201),
  getCoachRevenue: action(req => coach.revenue(req.user.id, req.input.query.month)),
  getCoachCourses: action(req => coach.listCourses(req.user.id)),
  getCoachCourseDetail: action(req => coach.courseDetail(req.user.id, req.input.params.courseId)),
  putCoachCourseDetail: action(req => coach.updateCourse(req.user.id, req.input.params.courseId, req.input.body)),
  putCoachProfile: action(req => coach.updateProfile(req.user.id, req.input.body)),
  getCoachProfile: action(req => coach.getProfile(req.user.id))
}
