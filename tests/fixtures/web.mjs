import assert from "node:assert/strict"
import yaml from "js-yaml"
import puppeteer from "puppeteer"

const origin = `http://127.0.0.1:${process.argv[2]}`
const browser = await puppeteer.launch({headless: true})
try {
  const failed = await fetch(`${origin}/lowlighter?template=invalid&cache=3600000`)
  assert.equal(failed.status, 400)
  assert.equal(failed.headers.get("cache-control"), "no-store")
  const page = await browser.newPage()
  const errors = []
  await page.setViewport({width: 1280, height: 850, hasTouch: true})
  page.on("pageerror", error => errors.push(error.message))
  await page.goto(`${origin}/?user=lowlighter`)
  await page.waitForFunction(() => document.querySelector(".surface iframe")?.style.aspectRatio)
  assert.equal(await page.$eval("#login", el => el.value), "lowlighter")
  assert.equal(await page.$eval(".brand img", el => el.getAttribute("src")), "/.metrics.svg")
  assert.equal(await page.$eval(".templates [aria-pressed=true]", el => el.textContent.trim()), "Bento")

  for (const width of [320, 728, 1280]) {
    await page.setViewport({width, height: 850, hasTouch: true})
    await page.waitForFunction(() => {
      const frame = document.querySelector(".surface iframe")
      const svg = frame.contentDocument.querySelector("svg")
      return svg && Math.abs(frame.clientHeight - svg.getBoundingClientRect().height) <= 1
    })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.ok(await page.$eval(".actions", actions => {
      const generate = actions.querySelector(".generate")
      const readme = actions.querySelector(".primary")
      return generate.textContent.trim() === "생성해보기" && generate.getBoundingClientRect().bottom < readme.getBoundingClientRect().top
    }))
  }

  const handle = name => `[data-plugin="${name}"] .grip`
  const center = async name => {
    const {x, y, width, height} = await (await page.$(handle(name))).boundingBox()
    return [x + width / 2, y + height / 2]
  }
  const preview = async (...names) => {
    await page.waitForFunction(expected => {
      const doc = document.querySelector(".surface iframe").contentDocument
      return [...doc.querySelectorAll("[data-partial]")].map(el => el.dataset.partial).join() === expected
    }, {timeout: 6000}, ["base.header", ...names].join())
    const checked = await page.$$eval(".plugin:has(:checked)", rows => rows.map(el => el.dataset.plugin))
    assert.deepEqual(checked, names)
  }
  const order = 'label[title="order"] input'
  await preview("languages", "habits")
  await page.mouse.move(...await center("languages"))
  await page.mouse.down()
  await page.mouse.move(...await center("habits"), {steps: 5})
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.equal(await page.$eval(order, el => el.value), "")
  await page.setViewport({width: 390, height: 850, hasTouch: true})
  await page.touchscreen.touchStart(...await center("habits"))
  await page.touchscreen.touchMove(...await center("languages"))
  await page.touchscreen.touchEnd()
  await preview("habits", "languages")
  await page.tap(handle("habits"))
  await page.tap('[data-plugin="habits"] .position button:last-child')
  await preview("languages", "habits")
  await page.$eval(order, input => {
    input.value = "base.header, habits, base.repositories, languages, music"
    input.dispatchEvent(new Event("input", {bubbles: true}))
  })
  await preview("habits", "languages")
  await page.focus(handle("languages"))
  await page.keyboard.press("ArrowUp")
  assert.equal(await page.$eval(order, el => el.value), "base.header, languages, base.repositories, habits, music")
  await page.keyboard.press("ArrowDown")
  await preview("habits", "languages")
  await page.tap(".reset-order")
  assert.equal(await page.$eval(order, el => el.value), "")
  await preview("languages", "habits")
  await page.setViewport({width: 1280, height: 850, hasTouch: true})
  await page.click(".divider button:last-child")
  assert.equal(await page.$(".plugin-controls:has(#result-gists) .configure"), null)
  await page.type("dialog input[type=search]", "tokscale")
  const username = 'label[title="tokscale.user"] input'
  await page.click(".results .configure")
  await page.click(username, {clickCount: 3})
  await page.type(username, "metrics-demo")
  await page.keyboard.press("Escape")
  await page.waitForSelector(".plugin-options", {hidden: true})
  assert.ok(await page.$("dialog.plugins[open]"))
  assert.equal(await page.$eval(".results .switch", el => el.checked), false)
  await page.click(".results .switch")
  await page.click("dialog.plugins .primary")
  assert.equal(await page.$(".advanced [title='tokscale.user']"), null)
  await page.setViewport({width: 320, height: 640, hasTouch: true})
  await page.tap('[data-plugin="tokscale"] .configure')
  assert.equal(await page.$eval(username, el => el.value), "metrics-demo")
  assert.ok(await page.$eval(".plugin-options", el => el.scrollWidth <= el.clientWidth))
  await page.tap(".plugin-options .primary")
  assert.ok(await page.$eval("#metric-tokscale", el => el.checked))
  await page.tap('[data-plugin="languages"] .configure')
  assert.ok(await page.$eval(".plugin-options", el => el.scrollHeight <= el.clientHeight))
  await page.tap(".plugin-options .primary")
  await page.setViewport({width: 1280, height: 850, hasTouch: true})
  await page.click(".settings .heading button")
  const select = async name => {
    await page.evaluate(name => [...document.querySelectorAll(".templates button")]
      .find(button => button.textContent.trim() === name).click(), name)
    await page.waitForFunction(name =>
      document.querySelector(".templates [aria-pressed=true]").textContent.trim() === name, {}, name)
  }
  const workflow = async () => {
    await page.click(".actions .primary")
    await page.waitForSelector("dialog[open] pre")
    const action = yaml.load(await page.$eval("pre", el => el.textContent))
    await page.keyboard.press("Escape")
    await page.waitForSelector("dialog[open]", {hidden: true})
    return action.jobs.metrics.steps[0].with
  }

  const checkCartridge = async (template, background) => {
    await page.waitForFunction(template => {
      const doc = document.querySelector(".surface iframe").contentDocument
      return doc?.querySelectorAll(".metrics-" + template + " .xp i").length === 52
    }, {}, template)
    const color = await page.$eval(".surface iframe", frame => {
      const doc = frame.contentDocument
      return doc.defaultView.getComputedStyle(doc.querySelector("main")).backgroundColor
    })
    assert.equal(color, background)
  }
  await select("Cartridge GitHub")
  await checkCartridge("cartridge-github", "rgb(13, 17, 23)")
  assert.equal((await workflow()).template, "cartridge-github")
  await select("Cartridge")
  await checkCartridge("cartridge", "rgb(24, 19, 47)")
  await preview("languages", "habits", "tokscale")
  await page.mouse.move(...await center("tokscale"))
  await page.mouse.down()
  await page.mouse.move(...await center("languages"), {steps: 8})
  await page.mouse.up()
  await preview("tokscale", "languages", "habits")
  await page.focus(handle("tokscale"))
  await page.keyboard.press("ArrowDown")
  await preview("languages", "tokscale", "habits")
  const custom = await page.$eval(order, el => el.value)
  assert.ok(custom.startsWith("base.header, languages, tokscale, habits"))
  await select("Terminal")
  assert.ok(await page.$eval(handle("tokscale"), el => el.disabled))
  assert.equal(await page.$('[data-plugin="tokscale"] .configure'), null)
  assert.equal((await workflow()).plugin_tokscale, undefined)
  await select("Ticket")
  await preview("languages", "tokscale", "habits")
  const options = await workflow()
  assert.equal(options.user, "lowlighter")
  assert.equal(options.template, "ticket")
  assert.equal(options.plugin_tokscale, "yes")
  assert.equal(options.plugin_tokscale_user, "metrics-demo")
  assert.equal(options.config_order, custom)
  await page.click(".actions .primary")
  await page.click(".chooser button:last-child")
  const markdown = await page.$eval("pre", el => el.textContent)
  const url = new URL(markdown.match(/\((.*)\)$/)[1])
  assert.equal(url.origin, origin)
  assert.equal(url.pathname, "/lowlighter")
  assert.equal(url.searchParams.get("template"), "ticket")
  assert.equal(url.searchParams.get("tokscale"), "1")
  assert.equal(url.searchParams.get("tokscale.user"), "metrics-demo")
  assert.equal(url.searchParams.get("config.order"), custom)
  await page.keyboard.press("Escape")

  const [report] = await Promise.all([
    page.waitForResponse(response => response.url() === url.href),
    page.click(".actions .generate"),
  ])
  assert.equal(report.status(), 200)
  assert.equal(report.request().headers()["cache-control"], "no-cache")
  assert.equal(report.fromCache(), false)
  await page.waitForFunction(() => document.querySelector(".bar [role=status]").textContent.trim() === "@lowlighter")

  await page.click(".header-tools button")
  const dark = await page.evaluate(() => document.body.classList.contains("dark"))
  await Promise.all([page.waitForNavigation(), page.click('nav a[href^="/insights"]')])
  await page.waitForSelector(".analysis-search input")
  assert.equal(await page.$eval(".analysis-search input", el => el.value), "lowlighter")
  assert.equal(await page.evaluate(() => document.body.classList.contains("dark")), dark)
  assert.deepEqual(errors, [])
}
finally {
  await browser.close()
}
