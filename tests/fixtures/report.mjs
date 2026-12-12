import assert from "node:assert/strict"
import {JSDOM} from "jsdom"
import metrics from "../../source/app/metrics/index.mjs"
import {svg} from "../../source/app/metrics/utils.mjs"
import core from "../../source/plugins/core/index.mjs"
import {fixture} from "../mocks/report.mjs"
import {widgetValues, checkWidget} from "./widget-values.mjs"

const template = process.argv[2]
const {registry, data, render, conf, Templates} = await fixture(template)
const values = widgetValues(data)
values["base.header"] = () => [
  data.user.login, data.user.followers.totalCount, data.user.repositories.totalCount,
  data.user.calendar.contributionCalendar.totalContributions.toLocaleString("en-US"),
]
const results = {}

// Keep large SVGs and browser objects in this ESM process. Send only failures to Jest.
async function check(key, action) {
  try {
    await action()
    results[key] = null
  }
  catch (error) {
    results[key] = error.message
  }
}

function inspect(source, expected, verify) {
  const dom = new JSDOM(source, {contentType: "image/svg+xml"})
  try {
    const doc = dom.window.document
    const sections = [...doc.querySelectorAll("[data-partial]")]
    assert.deepEqual(sections.map(section => section.getAttribute("data-partial")), expected)
    assert.equal(doc.querySelectorAll("foreignObject #metrics-end").length, 1)
    assert.equal(doc.querySelector("fixture, script"), null, "Unescaped markup")
    const leak = source.match(/\b(?:undefined|NaN|Infinity)\b|\[object Object\]|could not render placeholder/)
    assert.ok(!leak, "Unavailable data leaked into report: " + leak?.[0])
    for (const img of doc.querySelectorAll("img"))
      assert.ok(img.getAttribute("src")?.startsWith("data:image/"), "Unembedded image")
    for (const use of doc.querySelectorAll("use"))
      assert.ok(doc.getElementById(use.getAttribute("href").slice(1)), "Unresolved icon")
    verify?.(doc)
  }
  finally {
    dom.window.close()
  }
}

const content = (doc, name) => doc.querySelector(`[data-partial="${name}"] .report-content`)

await check("registry", () => {
  const plugins = Object.keys(conf.metadata.plugins).filter(name => !["base", "core"].includes(name))
  assert.deepEqual([...registry].sort(), [...plugins, "base.header", "base.activity+community", "base.repositories"].sort())
  const {readme, supports, formats} = conf.metadata.templates[template]
  for (const name of plugins) assert.equal(readme.compatibility[name], true, name)
  for (const context of ["user", "organization", "repository"]) assert.ok(supports.includes(context), context)
  for (const format of ["svg", "png", "jpeg", "json"]) assert.ok(formats.includes(format), format)
})

for (const name of registry) {
  await check(name + ":normal", async () => {
    const plugins = name.startsWith("base.") ? {} : {[name]: data.plugins[name]}
    inspect(await render(name, {overrides: {plugins}}), [name], doc => {
      assert.equal(doc.querySelector(".error"), null, "Normal fixture rendered an error")
      assert.ok(content(doc, name), "Missing report content")
      checkWidget(name, content(doc, name), values)
    })
  })
  await check(name + ":disabled", async () => {
    inspect(await render(name, {state: "disabled"}), [], doc => {
      assert.equal(doc.querySelector(".report-content, .error"), null, "Disabled content leaked")
    })
  })
  if (!name.startsWith("base.")) await check(name + ":error", async () => {
    inspect(await render(name, {state: "error"}), [name], doc => {
      assert.equal(content(doc, name).querySelector(".error")?.textContent, "API unavailable <fixture> & retry later")
    })
  })
}

await check("composition", async () => {
  inspect(await render(), registry, doc => {
    for (const name of registry) checkWidget(name, content(doc, name), values)
    assert.ok(doc.querySelector("footer")?.textContent.includes(data.meta.generated))
  })
})

await check("messages", async () => {
  const warning = "Warning <fixture> & details", error = "Error <fixture> & details"
  const overrides = {
    base: {}, plugins: {},
    warnings: [{warning: {message: warning}}], errors: [{error: {message: error}}],
  }
  inspect(await render(registry, {overrides}), [], doc => {
    assert.equal(doc.querySelector(".warnings")?.textContent, warning)
    assert.equal(doc.querySelector(".error")?.textContent, error)
  })
})

await check("empty", async () => {
  const plugins = {
    music: {...data.plugins.music, tracks: []},
    stars: {repositories: []}, calendar: {years: []}, projects: {list: [], totalCount: 0},
    screenshot: {image: ""}, skyline: {compatibility: true, animation: []}, rss: {feed: []},
  }
  const names = registry.filter(name => name in plugins)
  inspect(await render(registry, {overrides: {base: {}, plugins}}), names, doc => {
    for (const name of names) assert.ok(content(doc, name).querySelector(".empty")?.textContent.trim(), name)
    assert.equal(doc.querySelector("footer"), null)
  })
})

const base = registry.filter(name => name.startsWith("base."))
for (const account of ["organization", "repository"]) await check(account, async () => {
  const repository = account === "repository"
  const overrides = {
    account,
    user: {...data.user, membersWithRole: {totalCount: 237}},
    q: {...data.q, repo: repository ? "test-project" : ""},
    repo: repository ? {contributors: {totalCount: 481}, deployments: {totalCount: 3}, environments: {totalCount: 7}} : null,
  }
  inspect(await render(base, {overrides}), ["base.header", "base.repositories"], doc => {
    const header = content(doc, "base.header").textContent
    assert.ok(header.includes(repository ? data.user.login + "/test-project" : data.user.login))
    assert.ok(header.includes(repository ? "481" : "237"))
    assert.doesNotMatch(header, /Followers/i)
  })
})

await check("charts", async () => {
  const html = await render(["lines", "calendar"])
  const page = await svg.page("report-charts")
  try {
    await page.setContent(html)
    for (const width of [320, 480]) {
      const {clipped, labels, tableColor, valueColor} = await page.evaluate(async width => {
        document.querySelector("svg").setAttribute("width", width)
        await document.fonts.ready
        const chart = document.querySelector('[data-partial="lines"] .report-chart svg')
        const bounds = chart.getBoundingClientRect()
        const labels = [...chart.querySelectorAll("text")]
        const clipped = labels.filter(label => {
          const box = label.getBoundingClientRect()
          return box.left < bounds.left - 1 || box.right > bounds.right + 1 ||
            box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1
        }).map(label => label.textContent)
        const table = document.querySelector(".stat-table--calendar")
        const value = table.querySelector("td.stat-number")
        return {clipped, labels: labels.length, tableColor: getComputedStyle(table).color, valueColor: getComputedStyle(value).color}
      }, width)
      assert.ok(labels > 0, "Missing line history axis labels")
      assert.deepEqual(clipped, [], "Clipped axis labels at " + width + "px")
      assert.equal(valueColor, tableColor, "Table measurements must inherit the table color")
    }
  }
  finally {
    await page.close()
  }
})

await check("engine", async () => {
  const message = "Ordered <fixture> & escaped"
  const q = {
    template, fortune: true, gists: true, traffic: true, "config.base64": false,
    "config.order": "fortune,unknown,fortune,traffic,gists,base.repositories",
  }
  const Plugins = {
    core,
    base({data: target}) {
      Object.assign(target, {account: "user", user: data.user, base: {header: true, repositories: true}})
    },
    fortune: () => ({text: message}),
    traffic: () => data.plugins.traffic,
    gists: () => data.plugins.gists,
  }
  conf.settings.optimize = true
  try {
    const {rendered, mime} = await metrics({login: data.user.login, q}, {conf, plugins: {}, verify: true}, {Templates, Plugins})
    assert.equal(mime, "image/svg+xml")
    inspect(rendered, ["fortune", "traffic", "gists", "base.repositories", "base.header"], doc => {
      assert.equal(doc.querySelector("[data-optimizable]"), null, "CSS optimization skipped")
      assert.equal(content(doc, "fortune").textContent.trim(), message)
      for (const name of ["traffic", "gists"]) checkWidget(name, content(doc, name), values)
      const height = Number(doc.documentElement.getAttribute("height"))
      assert.ok(height > 1 && height < 99999, "The browser did not size the SVG")
    })
    const page = await svg.page("report-test")
    await page.goto("data:image/svg+xml;base64," + Buffer.from(rendered).toString("base64"))
    const [traffic, gists] = await page.evaluate(async () => {
      await document.fonts.ready
      return ["traffic", "gists"].map(name => {
        const section = document.querySelector('[data-partial="' + name + '"]')
        const {top, bottom, left, right} = section.getBoundingClientRect()
        const display = getComputedStyle(section.querySelector(".report-kv")).display
        return {top, bottom, left, right, display, overflow: section.scrollWidth - section.clientWidth}
      })
    })
    for (const card of [traffic, gists]) {
      assert.equal(card.display, "grid", "Statistic layout lost during optimization")
      assert.ok(card.bottom > card.top && card.overflow <= 1, "Section is empty or overflows")
    }
    if (template === "bento") {
      assert.equal(traffic.top, gists.top)
      assert.ok(traffic.right <= gists.left, "Paired cards overlap")
    }
    else assert.ok(traffic.bottom <= gists.top, "Sections overlap")
  }
  finally {
    await svg.resize.browser?.close()
  }
})

console.log("REPORT_RESULTS=" + JSON.stringify(results))
