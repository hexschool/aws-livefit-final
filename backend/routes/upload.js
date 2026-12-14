const express = require('express')

const config = require('../config/index')
const { dataSource } = require('../db/data-source')
const uploadController = require('../controllers/upload')
const logger = require('../utils/logger')('Upload')
const auth = require('../middlewares/auth')({
  secret: config.get('secret').jwtSecret,
  userRepository: dataSource.getRepository('User'),
  logger
})

const rbac = require('../middlewares/rbac')
const router = express.Router()

router.use(auth, rbac({ system: 'coach_system', ranges: ['coach_profile'] }))

router.post('/', uploadController.postUploadImage)
router.post('/confirm', uploadController.confirmUpload)

module.exports = router
