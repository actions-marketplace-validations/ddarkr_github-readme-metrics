/**Mocked data */
export default function({faker, query, login = faker.internet.userName()}) {
  console.debug("metrics/compute/mocks > mocking graphql api result > base/user")
  const extended = query.includes("totalContributions")
  const weeks = []
  let total = 0
  const from = new Date(query.match(/from: "([^"]+)"/)[1])
  const to = new Date(query.match(/to: "([^"]+)"/)[1])
  for (const day = from; day <= to; day.setUTCDate(day.getUTCDate() + 1)) {
    if (!weeks.length || !day.getUTCDay())
      weeks.push({contributionDays: []})
    const count = faker.number.int(12)
    total += count
    const color = ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"][Math.ceil(count / 3)]
    weeks.at(-1).contributionDays.push({color, ...extended && {contributionCount: count, date: day.toISOString().slice(0, 10)}})
  }
  return {user: {calendar: {contributionCalendar: {weeks, ...extended && {totalContributions: total}}}}}
}
