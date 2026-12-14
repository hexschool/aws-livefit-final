const { api, expectSuccess } = require('./helpers')

async function loadRangeIds (admin) {
  const result = await api().get('/api/admin/permission/ranges').set(admin)
  expectSuccess(result)
  return Object.fromEntries(result.body.data.flatMap(group => group.sub_ranges.map(item => [item.name, item.id])))
}

module.exports = { loadRangeIds }
