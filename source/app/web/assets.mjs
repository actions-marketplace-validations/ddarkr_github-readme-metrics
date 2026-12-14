import {readFileSync} from "node:fs"
import octicons from "@primer/octicons"

//Share the same icons and template choices between Express and the static preview.
export function templates(conf, all = false) {
  const {enabled} = conf.settings.templates
  return Object.entries(conf.templates).map(([name, {partials}]) => ({
    name, partials,
    label: name === "cartridge-github" ? "Cartridge GitHub" : name.charAt(0).toUpperCase() + name.slice(1),
    enabled: all || !enabled.length || enabled.includes(name),
  }))
}

const names = [
  "book",
  "play",
  "code",
  "graph",
  "sun",
  "moon",
  "person",
  "mention",
  "check",
  "chevron-down",
  "grabber",
  "arrow-up",
  "arrow-down",
  "undo",
  "plus",
  "clock",
  "repo",
  "pulse",
  "gear",
  "screen-full",
  "x",
  "copy",
  "plug",
]
const symbols = names.map(name => `<symbol id="${name}" viewBox="0 0 16 16">${octicons[name].heights[16].path}</symbol>`)
function cartridgeThumbnail(template, background, bar, peak) {
  const landscape = readFileSync(new URL(`../../templates/${template}/partials/_landscape.ejs`, import.meta.url), "utf8")
  return `
    <rect width="100" height="60" fill="${background}"/>
    ${landscape.replace("<svg ", '<svg y="2" width="100" height="34" ')}
    ${Array.from({length: 22}, (_, i) => `<rect x="${6 + 4*i}" y="${53 - i*11%12}" width="3" height="${i*11%12 + 2}" fill="${i%3 ? bar : peak}"/>`).join("")}`
}
const thumbnails = {
  bento: `
    <rect width="100" height="60" fill="#e9e8f4"/>
    <rect x="7" y="6" width="86" height="15" rx="4" fill="white"/>
    <rect x="11" y="9" width="9" height="9" rx="3" fill="#9378ee"/>
    <path d="M24 12h23" stroke="#625a81" stroke-width="2.5"/>
    <path d="M24 16h14" stroke="#d2cede" stroke-width="2"/>
    <rect x="7" y="24" width="27" height="13" rx="3" fill="#c2b4ff"/>
    <rect x="36" y="24" width="27" height="13" rx="3" fill="#95ddd0"/>
    <rect x="66" y="24" width="27" height="13" rx="3" fill="#ffbf9f"/>
    <rect x="7" y="40" width="86" height="15" rx="4" fill="white"/>
    <path d="M11 45h78M11 50h78" stroke="#b5a6ec" stroke-width="3" stroke-dasharray="3 1"/>`,
  cartridge: cartridgeThumbnail("cartridge", "#19142f", "#a88afc", "#ff9fc4"),
  "cartridge-github": cartridgeThumbnail("cartridge-github", "#0d1117", "#238c46", "#56d364"),
  ticket: `
    <rect width="100" height="60" fill="#fffbea"/>
    <path fill="#1146c4" d="M0 0h100v13H0z"/>
    <path fill="#ffdc46" d="M8 4h10l-2 2H6zm0 3h6l-2 2H6z"/>
    <path stroke="#fff" stroke-width="2.5" d="M21 7h27M75 7h18"/>
    <path stroke="#203052" stroke-width="4" d="M7 26h21M74 26h19"/>
    <path fill="#1248cc" d="M43 24h6l-3-5h2l5 5h5v2h-5l-5 5h-2l3-5h-6z"/>
    <path stroke="#858896" stroke-dasharray="2 2" d="M0 37h100"/>
    <path stroke="#ffda4b" stroke-width="5" d="M7 45h14"/>
    <path stroke="#214eca" stroke-width="3" d="M24 45h32M7 52h52"/>
    <path stroke="#ff8950" stroke-width="3" d="M60 52h33"/>`,
  classic: `
    <rect width="100" height="60" fill="white"/>
    <circle cx="16" cy="15" r="9" fill="#d7e0e4"/>
    <path stroke="#475366" stroke-width="3" d="M30 11h34m-34 7h24"/>
    <path stroke="#c6d0dc" stroke-width="2" d="M8 29h84M8 35h74"/>
    <path stroke="#4caa65" stroke-width="10" stroke-dasharray="3 1" d="M8 47h84"/>`,
  terminal: `
    <rect width="100" height="60" fill="#1c2533"/>
    <path stroke="#6be8b9" stroke-width="3" d="M8 10h40M8 34h58"/>
    <path stroke="#dceaf9" stroke-width="2" d="M8 18h58M8 24h48M8 42h82M8 48h54"/>`,
}
for (const [name, content] of Object.entries(thumbnails))
  symbols.push(`<symbol id="template-${name}" viewBox="0 0 100 60">${content}</symbol>`)

export const icons = `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("\n")}</svg>`
