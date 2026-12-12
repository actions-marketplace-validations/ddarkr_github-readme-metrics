const processes = require("child_process")

const run = script => processes.execFileSync(process.execPath, ["--input-type", "module", "--eval", script], {cwd: require("path").join(__dirname, ".."), stdio: "pipe"})

describe("rendered data contracts", () => {
  test("calendar displays the contribution counts returned by GitHub", () => {
    run(`
      import assert from "node:assert/strict"
      import ejs from "ejs"
      import {JSDOM} from "jsdom"
      import fixture from "./tests/mocks/api/github/graphql/isocalendar.calendar.mjs"
      import {formatters} from "./source/app/metrics/utils.mjs"
      const response = fixture({
        faker: {number: {int: () => 10}},
        login: "calendar-user",
        query: 'from: "2026-01-01T00:00:00.000Z" to: "2026-01-18T00:00:00.000Z"',
      })
      const plugins = {calendar: {years: [{year: 2026, weeks: response.user.calendar.contributionCalendar.weeks}]}}
      const html = await ejs.renderFile("source/app/metrics/report/partials/calendar.ejs", {
        plugins, f: formatters().format,
      }, {async: true})
      const document = new JSDOM(html)
      try {
        assert.equal(document.window.document.querySelector("dd").textContent.trim(), "102")
      }
      finally {
        document.window.close()
      }
    `)
  })
  test("SVG verification rejects malformed XML before browser rendering", () => {
    run(`
      import assert from "node:assert/strict"
      import metrics from "./source/app/metrics/index.mjs"
      const conf = {
        settings: {templates: {default: "fixture", enabled: []}},
        templates: {fixture: {image: '<svg xmlns="http://www.w3.org/2000/svg"><g></svg>', style: "", fonts: "", views: [], partials: []}},
        metadata: {
          templates: {fixture: {formats: ["svg"]}},
          plugins: {core: {
            inputs: () => ({"debug.flags": [], "experimental.features": [], "config.order": []}),
            extras: () => true,
          }},
        },
      }
      await assert.rejects(
        metrics({login: "fixture", q: {}}, {conf, plugins: {}, verify: true}, {
          Plugins: {base: async () => {}}, Templates: {fixture: async () => {}},
        }),
        error => error.name === "SyntaxError",
      )
    `)
  })
})

describe.each(["bento", "cartridge", "cartridge-github", "ticket"])("%s report", template => {
  const registry = require(`../source/templates/${template}/partials/_.json`)
  let results
  beforeAll(() => {
    const output = processes.execFileSync(process.execPath, ["tests/fixtures/report.mjs", template], {
      cwd: require("node:path").join(__dirname, ".."), encoding: "utf8", stdio: "pipe", timeout: 55000,
    })
    results = JSON.parse(output.split("REPORT_RESULTS=").at(-1))
  })
  describe.each(registry)("%s", name => {
    test("renders actual data", () => expect(results[name + ":normal"]).toBeNull())
    test("omits disabled content", () => expect(results[name + ":disabled"]).toBeNull())
    if (!name.startsWith("base."))
      test("escapes service errors", () => expect(results[name + ":error"]).toBeNull())
  })
  test("registers all plugins and supported formats", () => expect(results.registry).toBeNull())
  test("composes all widgets once in registry order", () => expect(results.composition).toBeNull())
  test("escapes global messages when no widgets are enabled", () => expect(results.messages).toBeNull())
  test("explains empty results without disabled sections or footer", () => expect(results.empty).toBeNull())
  test.each(["organization", "repository"])("renders %s statistics", account => expect(results[account]).toBeNull())
  test("keeps line history labels in bounds and table values readable", () => expect(results.charts).toBeNull())
  test("preserves order, escaping and layout in optimized, resized SVGs", () => expect(results.engine).toBeNull())
})
