const express = require('express')

const router = express.Router()
const config = require('../config/index')
const { dataSource } = require('../db/data-source')
const logger = require('../utils/logger')('Admin')
const auth = require('../middlewares/auth')({
  secret: config.get('secret').jwtSecret,
  userRepository: dataSource.getRepository('User'),
  logger
})
const rbac = require('../middlewares/rbac')
const admin = require('../controllers/admin')
const permission = require('../controllers/permission')
const skill = require('../controllers/skill')
const permissions = require('../validators/permission')
const fields = require('../validators/admin')
const manageUsers = rbac({ system: 'admin_system', ranges: ['admin_user_management'] })
const manageRoles = rbac({ system: 'admin_system', ranges: ['admin_role_management'] })
const manageSkills = rbac({ system: 'admin_system', ranges: ['admin_skill_management'] })
const profile = rbac({ system: 'coach_system', ranges: ['coach_profile'] })
const courses = rbac({ system: 'coach_system', ranges: ['coach_courses'] })
const revenue = rbac({ system: 'coach_system', ranges: ['coach_revenue'] })

router.use(auth)
router.get('/users/list', manageUsers, permissions.listUsers, permission.listUsers)
router.get('/users/:userId/permissions', manageRoles, permissions.user, permission.getUserPermissions)
router.put('/users/:userId/permission/ranges', manageRoles, permissions.setUserRanges, permission.setUserRanges)
router.put('/users/:userId/permission/roles', manageUsers, permissions.setUserRoles, permission.setUserRoles)
router.get('/permission/history', manageRoles, permissions.history, permission.history)
router.get('/permission/roles', manageUsers, permission.listRoles)
router.get('/permission/ranges', manageRoles, permissions.listRanges, permission.listRanges)
router.post('/permission/role', manageRoles, permissions.createRole, permission.createRole)
router.put('/permission/role/:name', manageRoles, permissions.updateRole, permission.updateRole)
router.put('/permission/role/:name/ranges', manageRoles, permissions.setRoleRanges, permission.setRoleRanges)
router.post('/skills', manageSkills, fields.createSkill, skill.postSkill)
router.delete('/skills/:skillId', manageSkills, fields.deleteSkill, skill.delete)

router.post('/coaches/courses', courses, fields.createCourse, admin.postCourse)
router.get('/coaches/revenue', revenue, fields.revenue, admin.getCoachRevenue)
router.get('/coaches/courses', courses, admin.getCoachCourses)
router.get('/coaches/courses/:courseId', courses, fields.courseDetail, admin.getCoachCourseDetail)
router.put('/coaches/courses/:courseId', courses, fields.updateCourse, admin.putCoachCourseDetail)
router.post('/coaches/:userId', manageUsers, permissions.user, permission.promote)
router.put('/coaches', profile, fields.updateProfile, admin.putCoachProfile)
router.get('/coaches', profile, admin.getCoachProfile)

module.exports = router
