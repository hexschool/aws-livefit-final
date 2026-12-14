const { DataSource } = require('typeorm')
const config = require('../config/index')

const Skill = require('../entities/Skill')
const UserRange = require('../entities/UserRange')
const SystemList = require('../entities/SystemList')
const RbacRange = require('../entities/RbacRange')
const SystemRange = require('../entities/SystemRange')
const Role = require('../entities/Role')
const PermissionAudit = require('../entities/PermissionAudit')
const User = require('../entities/User')
const Coach = require('../entities/Coach')
const Course = require('../entities/Course')
const CreditPackage = require('../entities/CreditPackages')
const CreditPurchase = require('../entities/CreditPurchase')
const CourseBooking = require('../entities/CourseBooking')
const CoachLinkSkill = require('../entities/CoachLinkSkill')

const dataSource = new DataSource({
  type: 'postgres',
  host: config.get('db.host'),
  port: config.get('db.port'),
  username: config.get('db.username'),
  password: config.get('db.password'),
  database: config.get('db.database'),
  synchronize: false,
  migrations: [__dirname + '/migrations/*.js'],
  migrationsTableName: 'RBAC_MIGRATION',
  poolSize: 10,
  entities: [
    CreditPackage,
    Skill,
    User,
    Role,
    PermissionAudit,
    SystemList,
    RbacRange,
    SystemRange,
    UserRange,
    Coach,
    Course,
    CreditPurchase,
    CourseBooking,
    CoachLinkSkill
  ],
  ssl: config.get('db.ssl')
})

module.exports = { dataSource }
