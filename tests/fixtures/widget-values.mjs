import assert from "node:assert/strict"

const normalize = value => String(value).replace(/\s+/g," ").trim()

// Use fixture values from each plugin so labels or empty wrappers cannot pass.
export function widgetValues(data) {
  const p = data.plugins, f = data.f
  return {
    "base.header": () => [data.user.name, data.computed.registration],
    "base.activity+community": () => [data.computed.commits, data.user.issueComments.totalCount],
    "base.repositories": () => [data.computed.diskUsage, data.computed.repositories.stargazers],
    "16personalities": () => [p["16personalities"].type],
    achievements: () => p.achievements.list.map(x => x.title),
    activity: () => p.activity.events.map(x => x.repo),
    anilist: () => [p.anilist.user.name],
    calendar: () => [f(p.calendar.years.reduce((s,y) => s+y.weeks.reduce((s,w) => s+w.contributionDays.reduce((s,d) => s+d.contributionCount,0),0),0))],
    chess: () => [p.chess.meta.White, p.chess.meta.Black, p.chess.meta.Result],
    code: () => [p.code.snippet.filename, p.code.snippet.message],
    contributors: () => Object.keys(p.contributors.list),
    crypto: () => [p.crypto.symbol.toUpperCase(), p.crypto.current_price.toFixed(p.crypto.precision)],
    discussions: () => [p.discussions.started, p.discussions.comments],
    followup: () => [p.followup.issues.open, p.followup.pr.merged],
    fortune: () => [p.fortune.text],
    gists: () => [p.gists.totalCount, p.gists.files],
    habits: () => [p.habits.commits.fetched],
    introduction: () => [p.introduction.text],
    isocalendar: () => [p.isocalendar.streak.max],
    languages: () => p.languages.favorites.map(x => x.name),
    leetcode: () => Object.values(p.leetcode.problems).flatMap(({solved, count}) => [solved.toLocaleString("en-US"), count.toLocaleString("en-US")]),
    licenses: () => [f.license(p.licenses.default)],
    lines: () => p.lines.repos.map(x => x.handle),
    music: () => p.music.tracks.flatMap(x => [x.name, x.artist]),
    nightscout: () => [p.nightscout.data.at(-1).sgv],
    notable: () => p.notable.contributions.map(x => x.name),
    pagespeed: () => p.pagespeed.scores.map(x => x.title),
    people: () => p.people.types.flatMap(type => p.people[type].map(x => x.login)),
    poopmap: () => [p.poopmap.days],
    posts: () => p.posts.list.map(x => x.title),
    projects: () => p.projects.list.map(x => x.name),
    reactions: () => [p.reactions.total, p.reactions.comments],
    repositories: () => p.repositories.list.map(x => x.nameWithOwner || x.name),
    rss: () => p.rss.feed.map(x => x.title),
    screenshot: () => [],
    skyline: () => [],
    splatoon: () => [p.splatoon.player.name, p.splatoon.player.equipment.weapon.name],
    sponsors: () => [f(p.sponsors.count.active.total)],
    sponsorships: () => p.sponsorships.list.map(x => x.login),
    stackoverflow: () => [f(p.stackoverflow.user.reputation)],
    stargazers: () => [f(data.computed.repositories.stargazers)],
    starlists: () => p.starlists.lists.map(x => x.name),
    stars: () => p.stars.repositories.map(x => x.node.nameWithOwner),
    steam: () => [p.steam.player.name],
    stock: () => [p.stock.company, p.stock.symbol, p.stock.price.toFixed(2)],
    support: () => [f(p.support.stats.hearts)],
    tokscale: () => p.tokscale.models.map(x => x.name),
    topics: () => p.topics.list.map(x => x.name.toLowerCase()),
    traffic: () => [f(p.traffic.views.count), f(p.traffic.views.uniques)],
    tweets: () => [p.tweets.username],
    wakatime: () => [p.wakatime.languages[0].name],
  }
}

export function checkWidget(name, section, witness) {
  const text = normalize(section.textContent)
  assert.ok(!/\b(?:undefined|NaN)\b/.test(text), "Unavailable data leaked into output: "+text.slice(0,200))
  const expected = witness[name]()
  if (["screenshot", "skyline"].includes(name)) assert.ok(section.querySelector('img[src^="data:image/"]'), "Image content must be present and self-contained")
  else {
    assert.ok(expected.length, "No observable fixture values selected")
    for (const value of expected) {
      assert.ok(value !== undefined && value !== null && String(value).length, "Missing fixture witness")
      assert.ok(text.includes(normalize(value)), "Missing rendered value: "+value)
    }
  }
}
