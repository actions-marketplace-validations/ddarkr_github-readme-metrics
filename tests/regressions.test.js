const processes = require("child_process")

const run = script => processes.execFileSync("node", ["--input-type", "module", "--eval", script], {stdio: "pipe"})

describe("runtime regressions", () => {
  test("report headers request 52 weeks in both the bulk and fallback calendar queries", () => {
    run(`
      import assert from "node:assert/strict"
      import setup from "./source/app/metrics/setup.mjs"
      import {faker} from "@faker-js/faker"
      import {user, bulk} from "./tests/mocks/repositories.mjs"
      import calendar from "./tests/mocks/api/github/graphql/base.calendar.mjs"
      import repositories from "./tests/mocks/api/github/graphql/base.repositories.mjs"
      const {conf, Plugins} = await setup({log: false, sandbox: true})
      for (const [annualCalendar, q, annual] of [[true, {}, true], [false, {}, false], [true, {repo: "metrics"}, false], [true, {"base.header": false}, false]]) {
        const queries = []
        const data = {base: {}}
        const graphql = query => {
          if (query.startsWith("query BaseUser ")) return {user: structuredClone(user)}
          if (query.startsWith("query BaseRepositories ")) return repositories({faker, query})
          if (query.startsWith("query BaseUserX ")) {
            queries.push(query)
            throw new Error("Try the fallback calendar query")
          }
          if (query.startsWith("query BaseCalendar ")) {
            queries.push(query)
            return calendar({faker, query})
          }
          return {user: structuredClone(bulk)}
        }
        await Plugins.base({login: user.login, imports: {metadata: conf.metadata}, queries: conf.queries, rest: {}, data, graphql, q, annualCalendar}, conf)
        assert.equal(queries.length, 2)
        for (const query of queries) {
          assert.ok(!query.includes("$calendar"))
          assert.equal(query.includes("totalContributions"), annual)
          assert.equal(query.includes("date contributionCount"), annual)
        }
        const {weeks, totalContributions} = data.user.calendar.contributionCalendar
        const days = weeks.flatMap(week => week.contributionDays)
        assert.equal(days.length, annual ? 364 : 15)
        if (annual) assert.equal(totalContributions, days.reduce((n, day) => n + day.contributionCount, 0))
      }
    `)
  })

  test("format.error handles axios errors without a response", () => {
    run(`
      import assert from "assert/strict"
      import {formatters} from "./source/app/metrics/utils.mjs"
      const error = new Error("connect ECONNREFUSED")
      error.isAxiosError = true
      error.code = "ECONNREFUSED"
      const formatted = formatters().format.error(error)
      assert.match(formatted.error.message, new RegExp(error.code))
      assert.equal(formatted.error.instance, error.message)
    `)
  })

  test("imgb64 rejects failed and invalid image sources without reporting success", () => {
    run(`
      import assert from "assert/strict"
      import {imgb64} from "./source/app/metrics/utils.mjs"
      const originalFetch = globalThis.fetch
      const response = (body, status = 200) => ({
        ok: status >= 200 && status < 300,
        status,
        arrayBuffer: async () => new TextEncoder().encode(body).buffer,
      })
      try {
        globalThis.fetch = async image => {
          if (image.endsWith("/missing"))
            return response("", 404)
          if (image.endsWith(".svg"))
            return response("<html>not svg</html>")
          return response("not an image")
        }
        const encoded = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mOcOnfpfwAGfgLYttYINwAAAABJRU5ErkJggg=="
        assert.equal(await imgb64(encoded), encoded)
        assert.match(await imgb64("https://example.com/missing"), /^data:image\\/png;base64,/)
        assert.equal(await imgb64("https://example.com/missing", {fallback: false}), null)
        assert.equal(await imgb64("https://example.com/invalid.svg", {fallback: false}), null)
        assert.equal(await imgb64("https://example.com/invalid-raster", {fallback: false}), null)
        assert.equal(await imgb64("data:image/png;base64,bm90IGFuIGltYWdl", {fallback: false}), null)
      }
      finally {
        if (originalFetch)
          globalThis.fetch = originalFetch
        else
          delete globalThis.fetch
      }
    `)
  })

  test("svg.page coordinates concurrent browser recovery", () => {
    run(`
      import assert from "assert/strict"
      import {puppeteer, svg} from "./source/app/metrics/utils.mjs"
      const originalLaunch = puppeteer.launch
      const originalBrowser = svg.resize.browser
      let launches = 0
      let pages = 0
      let closes = 0
      const staleBrowser = {
        async version() {
          throw new Error("Connection closed")
        },
        async close() {
          closes++
        },
      }
      const browser = {
        async version() {
          return "Chrome/shared"
        },
        async newPage() {
          return {id: ++pages}
        },
      }
      svg.resize.browser = staleBrowser
      puppeteer.launch = async () => {
        launches++
        return browser
      }
      try {
        const created = await Promise.all([svg.page("first"), svg.page("second")])
        assert.equal(launches, 1)
        assert.equal(closes, 1)
        assert.deepEqual(created.map(({id}) => id).sort(), [1, 2])
      }
      finally {
        puppeteer.launch = originalLaunch
        svg.resize.browser = originalBrowser
      }
    `)
  })

  test("svg.page keeps a healthy shared browser after a local page failure", () => {
    run(`
      import assert from "assert/strict"
      import {puppeteer, svg} from "./source/app/metrics/utils.mjs"
      const originalLaunch = puppeteer.launch
      const originalBrowser = svg.resize.browser
      let closes = 0
      let launches = 0
      let attempts = 0
      const page = {id: "usable"}
      const browser = {
        async version() {
          return "Chrome/healthy"
        },
        async newPage() {
          attempts++
          if (attempts === 1)
            throw new Error("local page failure")
          return page
        },
        async close() {
          closes++
        },
      }
      svg.resize.browser = browser
      puppeteer.launch = async () => {
        launches++
        return browser
      }
      try {
        await assert.rejects(svg.page("first"), /local page failure/)
        assert.equal(closes, 0)
        assert.equal(launches, 0)
        assert.equal(await svg.page("second"), page)
      }
      finally {
        puppeteer.launch = originalLaunch
        svg.resize.browser = originalBrowser
      }
    `)
  })

  test("svg.page replaces and closes an unavailable browser once", () => {
    run(`
      import assert from "assert/strict"
      import {puppeteer, svg} from "./source/app/metrics/utils.mjs"
      const originalLaunch = puppeteer.launch
      const originalBrowser = svg.resize.browser
      let available = true
      let closes = 0
      let launches = 0
      const page = {id: "recovered"}
      const staleBrowser = {
        async version() {
          if (!available)
            throw new Error("Connection closed")
          return "Chrome/stale"
        },
        async newPage() {
          available = false
          throw new Error("Target closed")
        },
        async close() {
          closes++
        },
      }
      const recoveredBrowser = {
        async version() {
          return "Chrome/recovered"
        },
        async newPage() {
          return page
        },
      }
      svg.resize.browser = staleBrowser
      puppeteer.launch = async () => {
        launches++
        return recoveredBrowser
      }
      try {
        assert.equal(await svg.page("recovery"), page)
        assert.equal(closes, 1)
        assert.equal(launches, 1)
      }
      finally {
        puppeteer.launch = originalLaunch
        svg.resize.browser = originalBrowser
      }
    `)
  })

  test("long PNG and JPEG reports keep the content below Chromium's texture boundary", () => {
    run(`
      import assert from "node:assert/strict"
      import {svg, sharp} from "./source/app/metrics/utils.mjs"
      // Two solid regions make a repeated header detectable without comparing screenshots.
      const image = '<svg width="32" height="99999" xmlns="http://www.w3.org/2000/svg"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><div style="height:16384px;background:red"></div><div style="height:64px;background:blue"></div><div id="metrics-end"></div></div></foreignObject></svg>'
      try {
        for (const convert of ["png", "jpeg"]) {
          const {resized} = await svg.resize(image, {convert, paddings: "0,0"})
          const output = sharp(Buffer.from(resized))
          assert.equal((await output.metadata()).height, 16448)
          const pixel = await output.extract({left: 16, top: 16400, width: 1, height: 1}).raw().toBuffer()
          assert.ok(pixel[2] > 240 && pixel[0] < 10, "Repeated header in " + convert)
        }
      }
      finally {
        await svg.resize.browser?.close()
      }
    `)
  })

  test("svg.resize awaits its viewport and closes its page when rendering fails", () => {
    run(`
      import assert from "assert/strict"
      import {svg} from "./source/app/metrics/utils.mjs"
      const originalPage = svg.page
      let closed = 0
      let viewportReady = false
      const page = {
        async setViewport() {
          await Promise.resolve()
          viewportReady = true
        },
        on() {
          return page
        },
        async setContent() {
          assert.equal(viewportReady, true)
          throw new Error("render failed")
        },
        async close() {
          closed++
        },
      }
      svg.page = async () => page
      try {
        await assert.rejects(svg.resize("<svg></svg>", {paddings: "0,0"}), /render failed/)
        assert.equal(closed, 1)
      }
      finally {
        svg.page = originalPage
      }
    `)
  })

  test("wakatime aggregates duplicate stats as normalized fractions", () => {
    run(`
      import assert from "assert/strict"
      import wakatime from "./source/plugins/wakatime/index.mjs"
      import stats from "./tests/mocks/wakatime.mjs"
      const result = await wakatime({
        login: "ddarkr",
        q: {wakatime: true},
        data: {},
        account: {},
        imports: {
          axios: {get: async () => ({data: {data: stats}})},
          filters: {text: () => true},
          format: {error(error) { throw error }},
          metadata: {plugins: {wakatime: {
            enabled: () => true,
            inputs: () => ({
              sections: [],
              days: "7",
              limit: 5,
              url: "https://wakatime.com",
              user: "ddarkr",
              "languages.other": false,
              "languages.ignored": [],
              "repositories.visibility": "all",
            }),
          }}},
        },
      }, {enabled: true, token: "TOKEN"})
      assert.deepEqual(result.projects, [
        {name: "dotfiles", percent: 0.2, total: 200},
        {name: "metrics", percent: 0.15, total: 150},
      ])
      assert.deepEqual(result.languages, [
        {name: "JavaScript", percent: 0.3, total: 300},
        {name: "TypeScript", percent: 0.15, total: 150},
      ])
    `)
  })
})
