/*eslint-env browser*/
/*global Vue, axios, placeholder */
import {palette} from "/.js/metrics.mjs"
import {faker} from "/.js/faker/locale/en.mjs"
import {dragRow, movePlugin} from "./reorder.mjs"

placeholder.init({faker})
const featured = {
  languages: ["사용 언어", "code"],
  habits: ["코딩 습관", "clock"],
  repositories: ["인기 저장소", "repo"],
  activity: ["최근 활동", "pulse"],
}
const order = ["bento", "cartridge", "ticket", "cartridge-github", "classic", "terminal"]
const defaults = fields => Object.fromEntries(Object.entries(fields).map(([key, input]) => [key, input.defaulted]))
const get = async path => (await axios.get(path)).data

Vue.component("plugin-controls", {
  props: ["plugin", "value", "available", "pending", "searchResult"],
  computed: {
    switchId() {
      return (this.searchResult ? "result-" : "metric-") + this.plugin.name
    },
  },
  template: `
    <div class="plugin-controls">
      <label :for="switchId">
        <metric-icon :name="plugin.icon"></metric-icon><span>{{ plugin.label }}</span>
        <small v-if="plugin.deprecated">지원 종료 예정</small>
        <small v-if="!available">미지원</small>
        <small v-else-if="plugin.actionsOnly">Actions 전용</small>
        <small v-else-if="searchResult">{{ plugin.category }}</small>
      </label>
      <button v-if="available && plugin.configurable" class="configure" :disabled="pending"
        :aria-label="plugin.label + ' 설정'" :title="plugin.label + ' 설정'" aria-haspopup="dialog" @click="$emit('configure')">
        <metric-icon name="gear"></metric-icon>
      </button>
      <input :id="switchId" class="switch" type="checkbox" role="switch" :checked="available && value"
        :disabled="pending || !available" @change="$emit('input', $event.target.checked)">
    </div>`,
})

Vue.component("option-fields", {
  props: ["inputs", "values", "omit", "supports"],
  template: `
    <div class="fields">
      <label v-for="(input, key) in inputs" v-if="key !== omit" :key="key" :title="key">
        <span>{{ input.text.split('\\n')[0] }}<small v-if="!supports(input)"> Actions 전용</small></span>
        <input v-if="input.type === 'boolean'" type="checkbox" v-model="values[key]">
        <input v-else-if="input.type === 'number'" type="number" v-model.number="values[key]" :min="input.min" :max="input.max" step="any">
        <select v-else-if="input.type === 'select'" v-model="values[key]">
          <option v-for="item in input.values" :key="item" :value="item">{{ item }}</option>
        </select>
        <input v-else type="text" v-model="values[key]" :placeholder="input.placeholder">
      </label>
    </div>`,
})

Vue.component("code-block", {
  props: ["title", "code"],
  data: () => ({status: "복사"}),
  methods: {
    async copy() {
      try {
        await navigator.clipboard.writeText(this.code)
        this.status = "복사됨"
      }
      catch {
        const range = document.createRange()
        range.selectNodeContents(this.$refs.code)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        this.status = document.execCommand("copy") ? "복사됨" : "선택한 코드를 복사하세요"
      }
      setTimeout(() => {
        this.status = "복사"
      }, 2000)
    },
  },
  template: `
    <div class="snippet">
      <div class="heading"><strong>{{ title }}</strong>
        <button @click="copy" aria-live="polite"><metric-icon name="copy"></metric-icon>{{ status }}</button>
      </div>
      <pre ref="code" tabindex="0">{{ code }}</pre>
    </div>`,
})

//Keep the SVG's embedded fonts and styles isolated from the editor. Measure
//at export width, then scale the entire SVG down to fit the preview column.
Vue.component("report-frame", {
  props: ["svg"],
  computed: {
    content() {
      return `<!doctype html><style>body{margin:0}body>svg{display:block;margin:auto}</style>${this.svg}`
    },
  },
  methods: {
    async resize() {
      const doc = this.$el.contentDocument
      const svg = doc.querySelector("body > svg")
      if (!svg)
        return
      const marker = svg.querySelector("#metrics-end")
      const {width} = svg.getBoundingClientRect()
      if (marker) {
        await doc.fonts.ready
        await Promise.allSettled([...svg.querySelectorAll("img")].map(img => img.decode()))
        if (doc !== this.$el.contentDocument)
          return
        const height = marker.getBoundingClientRect().top - svg.getBoundingClientRect().top
        svg.setAttribute("height", Math.max(1, Math.ceil(height)))
        marker.remove()
      }
      const {height} = svg.getBoundingClientRect()
      if (!svg.hasAttribute("viewBox"))
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`)
      svg.style.maxWidth = "100%"
      svg.style.height = "auto"
      this.$el.style.maxWidth = `${width}px`
      this.$el.style.aspectRatio = `${width} / ${height}`
    },
  },
  template: '<iframe sandbox="allow-same-origin" title="리포트 미리보기" :srcdoc="content" @load="resize"></iframe>',
})

export default new Vue({
  el: "main",
  data: {
    theme: palette(), user: new URLSearchParams(location.search).get("user")?.replace(/^@/, "") || "",
    version: "", hosted: null, oauth: false, requests: {}, extras: false,
    ready: false, failure: "", error: "", pending: false, generated: false, image: "",
    metadata: {}, templates: [], selected: null, all: false,
    plugins: [], base: {}, enabled: {}, options: {}, config: {},
    announcement: "",
    sections: {header: "프로필", activity: "계정 활동", community: "커뮤니티", repositories: "저장소 통계", metadata: "생성 정보"},
    titles: {plugins: "플러그인 찾기", export: "README에 넣기", expand: "리포트 미리보기"},
    dialog: "", editing: null, search: "", markdown: false, origin: location.origin,
  },
  async mounted() {
    try {
      const session = localStorage.getItem("session.metrics")
      if (session)
        axios.defaults.headers.common["x-metrics-session"] = session
    }
    catch { /*Anonymous use doesn't require storage. */ }
    try {
      await this.init()
      this.ready = true
      this.mock()
    }
    catch (error) {
      this.failure = `리포트 설정을 불러오지 못했습니다. ${error.message}`
    }
    document.getElementById("loading").remove()
  },
  watch: {
    theme: {
      immediate: true,
      handler(value) {
        document.body.classList.toggle("dark", value === "dark")
        document.body.classList.toggle("light", value === "light")
      },
    },
    path() {
      if (this.ready)
        this.mock()
    },
  },
  computed: {
    valid() {
      return /^[-\w]{1,39}$/.test(this.user)
    },
    limited() {
      return [this.requests.rest, this.requests.graphql].some(api => api?.remaining === 0)
    },
    reset() {
      const seconds = Math.max(this.requests.rest.reset, this.requests.graphql.reset)
      if (!seconds)
        return "잠시"
      return new Date(seconds * 1000).toLocaleTimeString("ko-KR")
    },
    preview() {
      return this.version.endsWith("-preview")
    },
    active() {
      return this.sortable.filter(plugin => this.enabled[plugin.name])
    },
    visible() {
      return this.plugins.filter(plugin => featured[plugin.name] || this.enabled[plugin.name])
    },
    customOrder() {
      return new Set((this.config.order || "").split(",").map(key => key.trim()).filter(Boolean))
    },
    reportOrder() {
      return [...new Set([...this.customOrder, ...this.selected.partials])]
    },
    sortable() {
      const plugins = new Map(this.visible.filter(p => this.available(p)).map(p => [p.name, p]))
      return this.reportOrder.map(key => plugins.get(key)).filter(Boolean)
    },
    pinned() {
      return [...this.sortable, ...this.visible.filter(p => !this.available(p))]
    },
    matches() {
      return this.plugins.filter(plugin =>
        [plugin.name, plugin.label, plugin.category, this.metadata[plugin.name].name]
          .some(text => text.toLowerCase().includes(this.search.toLowerCase())))
    },
    //Serialize only changed fields of active plugins. The same settings
    //drive the preview, self-hosted URL and workflow, including false and 0.
    changes() {
      if (!this.selected)
        return []
      const changes = []
      const append = (name, values, prefix) => {
        for (const [key, input] of Object.entries(this.metadata[name].web)) {
          if (key === name || values[key] === input.defaulted)
            continue
          changes.push({key, input, value: values[key], prefix})
        }
      }
      append("base", this.options, "")
      append("core", this.config, "config.")
      for (const plugin of this.active)
        append(plugin.name, this.options, "plugin.")
      return changes
    },
    blocked() {
      return [
        ...(!this.selected.enabled ? [this.selected.name] : []),
        ...this.active.filter(p => p.actionsOnly).map(p => p.label),
        ...this.changes.filter(c => !this.supports(c.input)).map(c => c.key),
      ]
    },
    canGenerate() {
      return this.valid && !this.pending && !this.limited && !this.blocked.length
    },
    path() {
      if (!this.selected)
        return ""
      const params = new URLSearchParams({template: this.selected.name})
      for (const [part, enabled] of Object.entries(this.base))
        if (!enabled)
          params.set(`base.${part}`, "0")
      for (const plugin of this.active)
        params.set(plugin.name, "1")
      for (const {key, value, prefix} of this.changes)
        params.set(prefix === "config." ? prefix + key : key, value)
      return `/${encodeURIComponent(this.user)}?${params}`
    },
    server() {
      try {
        const url = new URL(this.origin)
        if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash)
          return url.origin
      }
      catch {
        return null
      }
      return null
    },
    sectionsOn() {
      return Object.keys(this.base).filter(key => this.base[key])
    },
    scopes() {
      const scopes = this.active.flatMap(plugin => this.metadata[plugin.name].scopes || [])
      if (this.sectionsOn.length)
        scopes.push(...this.metadata.base.scopes)
      return [...new Set(scopes)]
    },
    workflow() {
      const inputs = {user: this.user, template: this.selected.name, base: this.sectionsOn.join(", ")}
      for (const plugin of this.active)
        inputs[`plugin_${plugin.name}`] = "yes"
      for (const {key, value, prefix} of this.changes)
        inputs[(prefix + key).replaceAll(".", "_")] = typeof value === "boolean" ? (value ? "yes" : "no") : String(value)
      return [
        "name: Metrics",
        "on:",
        "  schedule:",
        "    - cron: '0 0 * * *'",
        "  workflow_dispatch:",
        "permissions:",
        "  contents: write",
        "jobs:",
        "  metrics:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: ddarkr/github-readme-metrics@master",
        "        with:",
        `          token: ${this.scopes.length ? "${{ secrets.METRICS_TOKEN }}" : "NOT_NEEDED"}`,
        "          filename: github-metrics.svg",
        ...Object.entries(inputs).map(([key, value]) => `          ${key}: ${JSON.stringify(value)}`),
      ].join("\n")
    },
  },
  methods: {
    drag(event, index) {
      dragRow(event, this.sortable.length, to => this.move(index, to))
    },
    move(from, to) {
      if (this.pending || !this.sortable[from] || !this.sortable[to] || from === to)
        return
      const {label} = this.sortable[from]
      const row = this.$refs.metrics.children[from]
      const focused = row.contains(document.activeElement)
      this.config.order = movePlugin(this.reportOrder, this.customOrder, this.sortable, {from, to})
      this.announcement = `${label}, ${this.sortable.length}개 중 ${to + 1}번째`
      if (focused)
        this.$nextTick(() => row.querySelector(".grip").focus())
    },
    resetOrder() {
      this.config.order = ""
      this.announcement = "기본 순서로 복원했습니다"
      this.$refs.findPlugins.focus({preventScroll: true})
    },
    async init() {
      const [metadata, templates, plugins, parts, extras, version, hosted, oauth] = await Promise.all([
        get("/.plugins.metadata"),
        get("/.templates"),
        get("/.plugins"),
        get("/.plugins.base"),
        get("/.extras").catch(() => false),
        get("/.version"),
        get("/.hosted"),
        get("/.oauth/enabled").catch(() => false),
        this.refreshRequests(),
      ])
      delete metadata.core.web.output
      this.metadata = metadata
      this.version = String(version)
      this.hosted = hosted
      this.oauth = oauth
      this.extras = extras
      const rank = item => order.includes(item.name) ? order.indexOf(item.name) : order.length
      this.templates = templates.filter(t => !["markdown", "repository"].includes(t.name)).sort((a, b) => rank(a) - rank(b))
      this.selected = this.templates.find(t => t.enabled) || this.templates[0]
      if (!this.selected)
        throw new Error("사용 가능한 템플릿이 없습니다.")
      this.plugins = plugins.filter(({name}) => metadata[name].supports.some(type => ["user", "organization"].includes(type)))
        .map(plugin => {
          const {web, name} = metadata[plugin.name]
          const [label, icon] = featured[plugin.name] || [name.replace(/^[^a-z0-9]+/i, ""), "plug"]
          const actionsOnly = !plugin.enabled || !this.supports(web[plugin.name])
          const configurable = Object.keys(web).some(key => key !== plugin.name)
          return {...plugin, label, icon, web, actionsOnly, configurable}
        })
      this.base = Object.fromEntries(parts.map(part => [part, part === "header"]))
      this.enabled = Object.fromEntries(this.plugins.map(p => [
        p.name, ["languages", "habits"].includes(p.name) && p.enabled && this.supports(p.web[p.name]),
      ]))
      this.config = {...defaults(metadata.core.web), timezone: new Intl.DateTimeFormat().resolvedOptions().timeZone}
      this.options = {
        ...Object.assign({}, ...this.plugins.map(p => defaults(p.web))), ...defaults(metadata.base.web),
        "languages.limit": 4, "languages.details": "percentage", "repositories.starred": 3,
        "habits.charts": this.supports(metadata.habits.web["habits.charts"]),
      }
    },
    async refreshRequests() {
      const requests = await get("/.requests").catch(() => null)
      if (!requests)
        return
      this.requests = requests
      if (!requests.login) {
        delete axios.defaults.headers.common["x-metrics-session"]
        try {
          localStorage.removeItem("session.metrics")
        }
        catch { /*Anonymous mode. */ }
      }
    },
    available(plugin) {
      return this.selected.partials.includes(plugin.name)
    },
    supports(input) {
      return !input.extras?.length || this.extras === true || (Array.isArray(this.extras) && input.extras.every(key => this.extras.includes(key)))
    },
    async configure(plugin) {
      this.editing = plugin
      await this.$nextTick()
      this.$refs.pluginOptions.showModal()
    },
    async show(name) {
      this.dialog = name
      this.search = ""
      this.markdown = false
      await this.$nextTick()
      this.$refs.dialog.showModal()
    },
    mock() {
      this.generated = false
      this.error = ""
      clearTimeout(this.timer)
      const timer = setTimeout(async () => {
        try {
          const enabled = Object.fromEntries(this.active.map(p => [p.name, true]))
          faker.seed(42)
          const image = await placeholder({
            version: this.version, user: this.valid ? this.user : "ddarkr", config: {...this.config, timezone: {name: this.config.timezone}},
            templates: {selected: this.selected.name}, plugins: {enabled: {...enabled, base: this.base}, options: this.options},
          })
          if (timer === this.timer)
            this.image = image
        }
        catch {
          if (timer === this.timer) {
            this.error = "예시를 만들지 못했습니다. 설정을 확인하거나 실제 데이터를 불러오세요."
            this.image = ""
          }
        }
      }, 200)
      this.timer = timer
    },
    async generate() {
      if (!this.canGenerate)
        return
      clearTimeout(this.timer)
      this.timer = null
      this.pending = true
      this.error = ""
      try {
        const {token} = await get(`/.uncache?user=${encodeURIComponent(this.user)}`)
        await get(`/.uncache?token=${encodeURIComponent(token)}`)
        //Flushing the server cache does not invalidate a cached response in the browser.
        const {data: image} = await axios.get(this.path, {headers: {"Cache-Control": "no-cache"}})
        if (typeof image !== "string" || !image.includes("<svg"))
          throw new Error("이 서버의 SVG 출력 설정을 확인하세요.")
        this.image = image
        this.generated = true
        this.$refs.stage.scrollIntoView({block: "nearest"})
      }
      catch (error) {
        this.error = `생성 실패 · ${error.response?.data || error.message}`
      }
      finally {
        this.pending = false
        this.refreshRequests()
      }
    },
  },
})
