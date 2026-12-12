const {execFileSync} = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, "../source/templates/modern-terminal/partials/_.json"), "utf8"))
let results

beforeAll(() => {
  const output = execFileSync(process.execPath, ["--input-type=module", "--eval", `
    import assert from "node:assert/strict"
    import fs from "node:fs/promises"
    import path from "node:path"
    import {JSDOM} from "jsdom"
    import {widgetValues, checkWidget} from "./tests/fixtures/widget-values.mjs"
    import {fixture} from "./tests/mocks/modern-terminal.mjs"
    const {registry, data, render} = await fixture()
    const p = data.plugins, witness = widgetValues(data)
    const results = {}
    for (const name of registry) {
      results[name] = {}
      for (const state of ["warp-dark", "warp-light", "disabled", ...(!name.startsWith("base.") ? ["error"] : [])]) {
        let dom
        try {
          assert.equal(typeof witness[name], "function", "Missing observable contract")
          if (!name.startsWith("base.")) assert.ok(p[name], "Widget fixture is missing")
          const normal = state.startsWith("warp-")
          const rendered = await render(name, {theme: normal ? state : "warp-dark", state: normal ? "normal" : state})
          dom = new JSDOM(rendered, {contentType: "image/svg+xml"})
          const doc = dom.window.document
          const section = doc.querySelector(".terminal-output")
          if (state === "disabled") assert.equal(section, null, "Disabled widget must not emit a block")
          else if (state === "error") {
            assert.equal(doc.querySelector(".error")?.textContent, "API unavailable <fixture> & retry later")
            assert.equal(doc.querySelector("fixture"), null, "Error text must be escaped")
          }
          else {
            assert.ok(section, "Enabled widget did not render")
            assert.equal(doc.querySelector(".error"), null, "Normal fixture rendered an error")
            checkWidget(name, section, witness)
            for (const use of doc.querySelectorAll("use")) assert.ok(doc.getElementById(use.getAttribute("href").slice(1)), "Unresolved icon")
            if (process.env.METRICS_WIDGET_OUTPUT) {
              await fs.mkdir(process.env.METRICS_WIDGET_OUTPUT, {recursive:true})
              await fs.writeFile(path.join(process.env.METRICS_WIDGET_OUTPUT, name+"."+state+".svg"), rendered)
            }
          }
          results[name][state] = null
        }
        catch (error) { results[name][state] = error.message }
        finally { dom?.window.close() }
      }
    }
    console.log("WIDGET_RESULTS="+JSON.stringify(results))
  `], {cwd: path.join(__dirname, ".."), encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 120000})
  results = JSON.parse(output.split("WIDGET_RESULTS=").at(-1).trim())
}, 130000)

describe.each(registry)("modern-terminal widget %s", name => {
  test.each(["warp-dark", "warp-light"])("renders actual data in %s", theme => {
    expect(results[name][theme]).toBeNull()
  })
  test("omits disabled content", () => {
    expect(results[name].disabled).toBeNull()
  })
  if (!name.startsWith("base.")) test("renders escaped service errors", () => {
    expect(results[name].error).toBeNull()
  })
})
