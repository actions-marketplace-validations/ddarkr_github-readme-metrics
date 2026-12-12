// Run with node .github/scripts/check-report-layout.mjs <output directory> [template ...]
import fs from "node:fs/promises"
import path from "node:path"
import {puppeteer, svg} from "../../source/app/metrics/utils.mjs"
import {fixture} from "../../tests/mocks/report.mjs"

const [directory, ...templates] = process.argv.slice(2)
if (!directory) throw new Error("Supply a directory for PNGs and layout measurements")
if (!templates.length) templates.push("bento", "cartridge", "cartridge-github", "ticket")
await fs.mkdir(directory, {recursive: true})

function stress({user, plugins, computed}) {
  const login = "developer".repeat(4)
  const repo = `${login}/${"longname".repeat(12)}`
  const description = `한글이 포함된 긴 설명 · ${"unbroken".repeat(20)}`
  return {
    user: {...user, login, name: description, location: "Seoul · Republic of Korea", followers: {totalCount: 12345678}},
    computed: {...computed, repositories: {...computed.repositories, stargazers: 12345678}},
    plugins: {
      ...plugins,
      repositories: {list: [{...plugins.repositories.list[0], nameWithOwner: repo, description, stargazerCount: 12345678}]},
      activity: {...plugins.activity, events: [{...plugins.activity.events[0], repo, content: description}]},
      languages: {...plugins.languages, favorites: plugins.languages.favorites.map(item => ({...item, name: "Jupyter Notebook"}))},
      code: {snippet: {...plugins.code.snippet, filename: repo, patch: description}},
    },
  }
}

async function inspect(expected, width) {
  // Match svg.resize: settle the fonts and images before measuring #metrics-end.
  const svg = document.querySelector("svg")
  svg.classList.add("no-animations")
  await document.fonts.ready
  await Promise.allSettled(Array.from(document.images, image => image.decode()))
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  const end = document.querySelector("#metrics-end").getBoundingClientRect()
  const height = Math.ceil(end.top)
  svg.setAttribute("height", height)
  const problems = new Set()
  if (end.width !== width || height < 1) problems.add(`Invalid bounds ${end.width} × ${height}`)
  for (const font of document.fonts) {
    if (font.status === "error") problems.add(`Failed font: ${font.family}`)
  }
  const sections = Array.from(document.querySelectorAll("[data-partial]"), element => {
    const name = element.dataset.partial
    const rect = element.getBoundingClientRect()
    const {x, y, width, height} = rect
    if (!width || !height) problems.add(`${name}: empty section`)
    if (element.querySelector(".report-content")?.getBoundingClientRect().height === 0)
      problems.add(`${name}: empty content`)
    return {name, x, y, width, height}
  })
  for (const name of expected) {
    if (sections.filter(item => item.name === name).length !== 1) problems.add(`${name}: missing or duplicate section`)
  }
  const lines = []
  const fonts = new Set()
  const container = document.querySelector("foreignObject")
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const label = node.textContent.trim().slice(0, 35)
    const element = node.parentElement
    if (!label || element.closest("style, title, foreignObject svg")) continue
    const name = element.closest("[data-partial]")?.dataset.partial ?? "frame"
    const range = document.createRange()
    range.selectNodeContents(node)
    const style = getComputedStyle(element)
    const clamp = element.closest(".clamped")?.getBoundingClientRect()
    for (const rect of range.getClientRects()) {
      if (!rect.width || !rect.height) continue
      if (clamp && rect.top > clamp.bottom - 1) continue
      fonts.add(parseFloat(style.fontSize))
      lines.push({name, label, rect, node})
    }
  }
  for (const image of document.images) {
    const name = image.closest("[data-partial]")?.dataset.partial ?? "frame"
    if (!image.naturalWidth || !image.width || !image.height) problems.add(`${name}: broken or hidden image`)
    lines.push({name, label: "image", rect: image.getBoundingClientRect(), node: image})
  }
  lines.sort((a, b) => a.rect.top - b.rect.top)
  for (const [index, {name, label, rect, node}] of lines.entries()) {
    if (rect.left < -1 || rect.right > width + 1 || rect.top < -1 || rect.bottom > height + 1)
      problems.add(`${name}: outside report: ${label}`)
    for (let j = index + 1; j < lines.length && lines[j].rect.top < rect.bottom - 3; j++) {
      const other = lines[j]
      if (other.node === node) continue
      if (Math.min(rect.right, other.rect.right) - Math.max(rect.left, other.rect.left) > 2)
        problems.add(`${name}: overlap: ${label} / ${other.label}`)
    }
  }
  for (const element of container.querySelectorAll("*")) {
    if (element.closest("foreignObject svg") || !element.clientWidth || !element.clientHeight) continue
    const name = element.closest("[data-partial]")?.dataset.partial ?? "frame"
    const clipsHeight = getComputedStyle(element).overflowY !== "visible" && !element.matches(".clamped")
    if (element.scrollWidth > element.clientWidth + 1 || (clipsHeight && element.scrollHeight > element.clientHeight + 1))
      problems.add(`${name}: overflow in ${element.localName}.${element.className} (${element.scrollWidth}×${element.scrollHeight} in ${element.clientWidth}×${element.clientHeight})`)
  }
  const charts = Array.from(container.querySelectorAll(".report-chart svg"), chart => {
    const name = chart.closest("[data-partial]").dataset.partial
    const rect = chart.getBoundingClientRect()
    if (!rect.width || !rect.height || rect.left < -1 || rect.right > width + 1)
      problems.add(`${name}: invisible or clipped chart`)
    if (!chart.hasAttribute("viewBox") && (Number(chart.getAttribute("width")) > rect.width + 1 || Number(chart.getAttribute("height")) > rect.height + 1))
      problems.add(`${name}: fixed chart exceeds viewport without a viewBox`)
    return {name, width: rect.width, height: rect.height}
  })
  if (!fonts.size) problems.add("No visible text")
  return {width, height, sections, fonts: [...fonts], images: document.images.length, charts, problems: [...problems]}
}

const browser = await puppeteer.launch()
try {
  const page = await browser.newPage()
  await page.setOfflineMode(true)
  for (const template of templates) {
    const {registry, data, render} = await fixture(template)
    const sample = ["base.header", "languages", "habits", "repositories", "activity", "lines"]
    const plugins = registry.filter(name => !name.startsWith("base."))
    for (const [state, names, widths] of [
      ["all", registry, [320, 480, 740, 980]],
      ["error", plugins, [320, 480]],
      ["long", [...sample, "code"], [320, 480]],
      ["sample", sample, [480]],
    ]) {
      for (const width of widths) {
        const label = `${template}-${state}-${width}`
        const overrides = {large: width === 740, columns: width === 320 || width === 980, ...(state === "long" ? stress(data) : {})}
        const rendered = await render(names, {state: state === "error" ? state : "normal", overrides})
        await page.setViewport({width, height: 980})
        await page.setContent(rendered)
        await page.addStyleTag({content: "body {margin: 0; padding: 0}"})
        const result = await page.evaluate(inspect, names, width)
        await fs.writeFile(path.join(directory, `${label}.json`), JSON.stringify(result, null, 2))
        const png = await svg.capture(page, {width, height: result.height, convert: "png"})
        await fs.writeFile(path.join(directory, `${label}.png`), png)
        console.log(label, result.sections.length, "sections,", result.problems.length, "problems", ...result.problems.slice(0, 3))
        if (result.problems.length) process.exitCode = 1
      }
    }
  }
}
finally {
  await browser.close()
}
