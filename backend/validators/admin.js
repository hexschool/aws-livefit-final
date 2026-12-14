const Joi = require('joi')
const validate = require('../middlewares/validate')

const id = Joi.string().guid({ separator: '-' }).lowercase().required()
const text = Joi.string().trim().required()
const count = Joi.number().integer().min(0).max(2147483647).strict().required()
const url = Joi.string().uri({ scheme: ['https'] }).max(2048)
const courseId = Joi.object({ courseId: id })
const course = Joi.object({
  skill_id: id,
  name: text.max(100),
  description: text,
  start_at: Joi.string().isoDate().required(),
  end_at: Joi.string().isoDate().required(),
  max_participants: count,
  meeting_url: url.required()
})
const profile = Joi.object({
  experience_years: count,
  description: text,
  skill_ids: Joi.array().items(id).min(1).unique().required(),
  profile_image_key: Joi.string().max(512).empty('').allow(null),
  profile_image_url: Joi.when('profile_image_key', {
    is: Joi.string().required(), then: Joi.strip(), otherwise: url.required()
  })
})
const months = ['january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december']

module.exports = {
  createSkill: validate({ body: Joi.object({ name: text.max(50) }) }),
  deleteSkill: validate({ params: Joi.object({ skillId: id }) }, 'ID錯誤'),
  createCourse: validate({ body: course }),
  updateCourse: validate({ params: courseId, body: course }),
  courseDetail: validate({ params: courseId }),
  revenue: validate({ query: Joi.object({
    month: Joi.string().custom((name, helpers) => {
      const index = months.indexOf(name)
      return index < 0 ? helpers.error('any.invalid') : index
    }).required()
  }) }),
  updateProfile: validate({ body: profile })
}
