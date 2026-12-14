const rangeRelations = { group: true, permission: true }
const roleRelations = { ranges: rangeRelations }
const accessRelations = { roles: roleRelations, overrides: { range: rangeRelations } }

module.exports = { accessRelations, roleRelations, rangeRelations }
