/*eslint-env browser*/
/*global Vue, axios */
import {palette} from "/.js/metrics.mjs"

const query = new URLSearchParams(location.search)
const segments = location.pathname.split("/").filter(Boolean)
const login = segments[1] && segments[1] !== "index.html" ? segments[1] : query.get("user") || ""

export default new Vue({
  //Initialization
  el: "main",
  async mounted() {
    if (this.embed && this.localstorage)
      return this.search()
    try {
      const session = localStorage.getItem("session.metrics")
      if (session)
        axios.defaults.headers.common["x-metrics-session"] = session
    }
    catch { /*Storage may be disabled. */ }
    if (login || this.localstorage)
      this.search()

    await Promise.allSettled([
      this.updateRequests(),
      //Version
      (async () => {
        const {data: version} = await axios.get("/.version")
        this.version = `v${version}`
      })(),
      //Hosted
      (async () => {
        const {data: hosted} = await axios.get("/.hosted")
        this.hosted = hosted
      })(),
      //OAuth
      (async () => {
        const {data: enabled} = await axios.get("/.oauth/enabled")
        this.oauth = enabled
      })(),
    ])
  },
  //Watchers
  watch: {
    palette: {
      immediate: true,
      handler(current, previous) {
        document.querySelector("body").classList.remove(previous)
        document.querySelector("body").classList.add(current)
      },
    },
  },
  //Methods
  methods: {
    async updateRequests() {
      const {data} = await axios.get("/.requests")
      this.requests = data
      if (!data.login) {
        delete axios.defaults.headers.common["x-metrics-session"]
        try {
          localStorage.removeItem("session.metrics")
        }
        catch { /*Storage may be disabled. */ }
      }
    },
    format(type, value, options) {
      switch (type) {
        case "number":
          return Number.isFinite(value) ? new Intl.NumberFormat("ko-KR", options).format(value) : "—"
        case "date":
          return new Intl.DateTimeFormat("ko-KR", options).format(new Date(value))
        case "comment": {
          const baseUrl = String.raw`https?:\/\/(?:www\.)?github.com\/([\w.-]+\/[\w.-]+)\/`
          return value
            .replace(
              RegExp(baseUrl + String.raw`(?:issues|pull|discussions)\/(\d+)(?:\?[\w-]+)?(#[\w-]+)?(?=<)`, "g"),
              (_, repo, id, comment) => `${options?.repo === repo ? "" : repo}#${id}${comment ? " (comment)" : ""}`,
            ) //-> 'ddarkr/metrics#123'
            .replace(
              RegExp(baseUrl + String.raw`commit\/([\da-f]+)(?=<)`, "g"),
              (_, repo, sha) => (options?.repo === repo ? "" : `${repo}@`) + sha,
            ) //-> 'ddarkr/metrics@123abc'
            .replace(
              RegExp(baseUrl + String.raw`compare\/([\w-.]+...[\w-.]+)(?=<)`, "g"),
              (_, repo, tags) => (options?.repo === repo ? "" : `${repo}@`) + tags,
            ) //-> 'ddarkr/metrics@1.0...1.1'
            .replace(
              /[^&]#(\d+)/g,
              (_, id) => `<a href="https://github.com/${options?.repo}/issues/${id}">#${id}</a>`,
            ) //-> #123
            .replace(
              /@([-\w]+)/g,
              (_, user) => `<a href="https://github.com/${user}">@${user}</a>`,
            ) //-> @user
        }
      }
      return value
    },
    async search() {
      if (this.pending)
        return
      this.user = this.input.trim().replace(/^@/, "")
      this.input = this.user
      this.loaded = []
      this.expanded = false
      this.allLanguages = false
      this.progress = 0
      try {
        this.error = null
        this.metrics = null
        this.pending = true
        if (this.localstorage) {
          this.metrics = JSON.parse(localStorage.getItem("local.metrics") ?? "null")
          this.loaded = ["base", ...Object.keys(this.metrics?.rendered?.plugins ?? {})]
          return
        }
        if (!/^[-\w]+$/.test(this.user))
          throw new Error("GitHub 아이디를 확인하세요.")
        const {processing, ...data} = (await axios.get(`/insights/query/${this.user}`)).data
        if (processing) {
          let completed = 0
          this.progress = 1 / (data.plugins.length + 1)
          const retry = async (plugin, attempts = 60, interval = 10) => {
            if (this.loaded.includes(plugin))
              return
            do {
              try {
                const {data} = await axios.get(`/insights/query/${this.user}/${plugin}`)
                if (!data)
                  throw new Error(`${plugin}: no data`)
                if (plugin === "base")
                  this.metrics = {rendered: data, mime: "application/json", errors: []}
                else
                  this.$set(this.metrics.rendered.plugins, plugin, data)
                break
              }
              catch {
                console.warn(`${plugin}: no data yet, retrying in ${interval} seconds`)
                await new Promise(solve => setTimeout(solve, interval * 1000))
              }
            }
            while (--attempts)
            completed++
            this.progress = completed / (data.plugins.length + 1)
            this.loaded.push(plugin)
          }
          await retry("base", 30, 5)
          if (!this.account)
            throw new Error("계정 정보를 가져오지 못했습니다.")
          await Promise.allSettled(data.plugins.map(plugin => retry(plugin)))
        }
        else {
          this.metrics = data
          this.loaded = ["base", ...Object.keys(this.metrics?.rendered?.plugins ?? {})]
        }
      }
      catch (error) {
        this.error = error.response?.data?.message ?? error.response?.data ?? error.message
      }
      finally {
        this.pending = false
        if (!this.localstorage)
          await this.updateRequests().catch(() => null)
      }
    },
  },
  //Computed properties
  computed: {
    summary() {
      const org = this.account.type === "organization"
      const {repositories} = this.stats
      return {
        [Number.isFinite(repositories?.totalCount) ? "저장소" : "분석한 저장소"]: repositories?.totalCount ?? repositories?.nodes?.length,
        스타: this.metrics.rendered.computed?.repositories?.stargazers,
        [org ? "멤버" : "팔로워"]: org ? this.stats.membersWithRole?.totalCount : this.stats.followers?.totalCount,
      }
    },
    warnings() {
      return Object.entries(this.metrics?.rendered.plugins ?? {}).map(([_, value]) => value?.error).filter(value => value)
    },
    stats() {
      return this.metrics?.rendered?.user ?? null
    },
    sponsors() {
      return this.metrics?.rendered.plugins?.sponsors ?? null
    },
    ranked() {
      return this.metrics?.rendered.plugins?.achievements?.list?.filter(({leaderboard}) => leaderboard).sort((a, b) => a.leaderboard.type.localeCompare(b.leaderboard.type)) ?? []
    },
    achievements() {
      return this.metrics?.rendered.plugins?.achievements?.list?.filter(({leaderboard}) => !leaderboard).filter(({title}) => !/(?:automator|octonaut|infographile)/i.test(title)) ?? []
    },
    introduction() {
      return this.metrics?.rendered.plugins?.introduction?.text ?? ""
    },
    followup() {
      return this.metrics?.rendered.plugins?.followup ?? null
    },
    calendar() {
      if (this.metrics?.rendered.plugins?.calendar) {
        return Object.assign(this.metrics?.rendered.plugins?.calendar, {
          color(c) {
            return {
              "#ebedf0": "var(--color-calendar-graph-day-bg)",
              "#9be9a8": "var(--color-calendar-graph-day-L1-bg)",
              "#40c463": "var(--color-calendar-graph-day-L2-bg)",
              "#30a14e": "var(--color-calendar-graph-day-L3-bg)",
              "#216e39": "var(--color-calendar-graph-day-L4-bg)",
            }[c] ?? c
          },
        })
      }
      return null
    },
    isocalendar() {
      return (this.metrics?.rendered.plugins?.isocalendar?.svg ?? "")
        .replace(/#ebedf0/gi, "var(--color-calendar-graph-day-bg)")
        .replace(/#9be9a8/gi, "var(--color-calendar-graph-day-L1-bg)")
        .replace(/#40c463/gi, "var(--color-calendar-graph-day-L2-bg)")
        .replace(/#30a14e/gi, "var(--color-calendar-graph-day-L3-bg)")
        .replace(/#216e39/gi, "var(--color-calendar-graph-day-L4-bg)")
    },
    languages() {
      return Object.assign(this.metrics?.rendered.plugins?.languages?.favorites ?? [], {total: this.metrics?.rendered.plugins?.languages.total})
    },
    reactions() {
      return this.metrics?.rendered.plugins?.reactions ?? null
    },
    repositories() {
      return this.metrics?.rendered.plugins?.repositories?.list ?? []
    },
    stars() {
      return {repositories: this.metrics?.rendered.plugins?.stars?.repositories?.map(({node, starredAt}) => ({...node, starredAt})) ?? []}
    },
    topics() {
      return this.metrics?.rendered.plugins?.topics?.list ?? []
    },
    activity() {
      return this.metrics?.rendered.plugins?.activity?.events ?? []
    },
    contributions() {
      return this.metrics?.rendered.plugins?.notable?.contributions ?? []
    },
    account() {
      if (!this.stats?.login)
        return null
      const {login, name} = this.stats
      return {login, name, avatar: this.metrics.rendered.computed?.avatar, type: this.metrics?.rendered.account}
    },
    url() {
      return `${window.location.protocol}//${window.location.host}/insights/${this.user}`
    },
    preview() {
      return /-preview$/.test(this.version)
    },
    rlreset() {
      const seconds = Math.max(this.requests.graphql.reset, this.requests.rest.reset)
      return seconds ? new Date(seconds * 1000).toLocaleTimeString("ko-KR") : ""
    },
  },
  //Data initialization
  data: {
    version: "",
    hosted: null,
    user: login,
    input: login,
    embed: !!query.get("embed"),
    localstorage: !!query.get("localstorage"),
    requests: null,
    palette: palette(),
    metrics: null,
    pending: false,
    oauth: false,
    error: null,
    config: {},
    progress: 0,
    expanded: false,
    allLanguages: false,
    loaded: [],
  },
})
