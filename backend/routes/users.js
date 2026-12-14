const express = require('express')

const router = express.Router()
const config = require('../config/index')
const { dataSource } = require('../db/data-source')
const logger = require('../utils/logger')('Users')
const usersController = require('../controllers/users')
const auth = require('../middlewares/auth')({
  secret: config.get('secret').jwtSecret,
  userRepository: dataSource.getRepository('User'),
  logger
})

const member = require('../middlewares/rbac')({ system: 'user_system', ranges: ['member_center'] })

router.post('/signup', usersController.postSignup)

router.post('/login', usersController.postLogin)

router.get('/profile', auth, usersController.getProfile)

router.get('/credit-package', auth, member, usersController.getCreditPackage)

router.put('/profile', auth, member, usersController.putProfile)

router.put('/password', auth, member, usersController.putPassword)

router.get('/courses', auth, member, usersController.getCourseBooking)

module.exports = router
