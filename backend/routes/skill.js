const express = require('express')

const router = express.Router()
const skillController = require('../controllers/skill')

router.get('/', skillController.getAll)

module.exports = router
