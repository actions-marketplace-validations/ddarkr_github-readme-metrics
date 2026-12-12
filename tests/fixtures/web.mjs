import assert from "node:assert/strict"
import yaml from "js-yaml"
import puppeteer from "puppeteer"

const origin = `http://127.0.0.1:${process.argv[2]}`
const browser = await puppeteer.launch({headless: true})
try {
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  await page.goto(`${origin}/?user=lowlighter`)
  await page.waitForFunction(() => document.querySelector(".surface iframe")?.style.aspectRatio)
  assert.equal(await page.$eval("#login", el => el.value), "lowlighter")
  assert.equal(await page.$eval(".brand img", el => el.getAttribute("src")), "/.metrics.svg")
  assert.equal(await page.$eval(".templates [aria-pressed=true]", el => el.textContent.trim()), "Bento")

  for (const width of [320, 728, 1280]) {
    await page.setViewport({width, height: 850})
    await page.waitForFunction(() => {
      const frame = document.querySelector(".surface iframe")
      const svg = frame.contentDocument.querySelector("svg")
      return svg && Math.abs(frame.clientHeight - svg.getBoundingClientRect().height) <= 1
    })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }

  await page.click(".divider button")
  await page.type("dialog input[type=search]", "tokscale")
  await page.click(".results .switch")
  await page.click("dialog .primary")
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
  await select("Terminal")
  assert.equal((await workflow()).plugin_tokscale, undefined)
  await select("Ticket")
  const options = await workflow()
  assert.equal(options.user, "lowlighter")
  assert.equal(options.template, "ticket")
  assert.equal(options.plugin_tokscale, "yes")
  await page.click(".actions .primary")
  await page.click(".chooser button:last-child")
  const markdown = await page.$eval("pre", el => el.textContent)
  const url = new URL(markdown.match(/\((.*)\)$/)[1])
  assert.equal(url.origin, origin)
  assert.equal(url.pathname, "/lowlighter")
  assert.equal(url.searchParams.get("template"), "ticket")
  assert.equal(url.searchParams.get("tokscale"), "1")
  await page.keyboard.press("Escape")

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
