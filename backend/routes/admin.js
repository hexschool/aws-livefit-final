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
const manageUsers = rbac({ system: 'admin_system', ranges: ['admin_user_management'] })
const manageRoles = rbac({ system: 'admin_system', ranges: ['admin_role_management'] })
const manageSkills = rbac({ system: 'admin_system', ranges: ['admin_skill_management'] })
const profile = rbac({ system: 'coach_system', ranges: ['coach_profile'] })
const courses = rbac({ system: 'coach_system', ranges: ['coach_courses'] })
const revenue = rbac({ system: 'coach_system', ranges: ['coach_revenue'] })

router.use(auth)
router.get('/users/list', manageUsers, permission.listUsers)
router.get('/users/:userId/permissions', manageRoles, permission.getUserPermissions)
router.put('/users/:userId/permission/ranges', manageRoles, permission.setUserRanges)
router.put('/users/:userId/permission/roles', manageUsers, permission.setUserRoles)
router.get('/permission/roles', manageUsers, permission.listRoles)
router.get('/permission/ranges', manageRoles, permission.listRanges)
router.post('/permission/role', manageRoles, permission.createRole)
router.put('/permission/role/:name', manageRoles, permission.updateRole)
router.put('/permission/role/:name/ranges', manageRoles, permission.setRoleRanges)
router.post('/skills', manageSkills, skill.postSkill)
router.delete('/skills/:skillId', manageSkills, skill.delete)

router.post('/coaches/courses', courses, admin.postCourse)
router.get('/coaches/revenue', revenue, admin.getCoachRevenue)
router.get('/coaches/courses', courses, admin.getCoachCourses)
router.get('/coaches/courses/:courseId', courses, admin.getCoachCourseDetail)
router.put('/coaches/courses/:courseId', courses, admin.putCoachCourseDetail)
router.post('/coaches/:userId', manageUsers, permission.promote)
router.put('/coaches', profile, admin.putCoachProfile)
router.get('/coaches', profile, admin.getCoachProfile)

module.exports = router
