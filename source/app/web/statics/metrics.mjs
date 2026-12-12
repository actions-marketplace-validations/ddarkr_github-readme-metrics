/*eslint-env browser*/
/*global Vue, axios */
export function palette() {
  try {
    const saved = localStorage.getItem("metrics.theme")
    if (["light", "dark"].includes(saved))
      return saved
  }
  catch { /*Storage may be disabled. */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

Vue.component("metric-icon", {
  props: ["name"],
  template: '<svg class="metric-icon" aria-hidden="true"><use :href="\'/.icons.svg#\' + name"></use></svg>',
})

Vue.component("metrics-header", {
  props: ["active", "user", "oauth", "login"],
  data: () => ({theme: palette(), modes: []}),
  async mounted() {
    this.modes = (await axios.get("/.modes")).data
  },
  computed: {
    query() {
      return this.user ? `?${new URLSearchParams({user: this.user})}` : ""
    },
    signIn() {
      return `/.oauth?${new URLSearchParams({from: location.href})}`
    },
  },
  methods: {
    toggle() {
      this.theme = this.theme === "light" ? "dark" : "light"
      this.$emit("theme", this.theme)
      try {
        localStorage.setItem("metrics.theme", this.theme)
      }
      catch { /*The current page still follows the selection. */ }
    },
  },
  template: `
    <div class="metrics-header">
      <div class="metrics-wrap top-row">
        <a class="brand" href="https://github.com/ddarkr/github-readme-metrics" target="_blank" rel="noopener">
          <img src="/.metrics.svg" alt="Metrics" width="32" height="32">
          <span>ddarkr</span><span>/</span><strong>github-readme-metrics</strong>
        </a>
        <div class="header-tools">
          <a href="https://github.com/ddarkr/github-readme-metrics#documentation" aria-label="사용 가이드" title="사용 가이드" target="_blank" rel="noopener">
            <metric-icon name="book"></metric-icon><span>사용 가이드</span>
          </a>
          <a v-if="oauth" :href="signIn" :title="login || 'GitHub 로그인'" :aria-label="login || 'GitHub 로그인'">
            <metric-icon name="person"></metric-icon><span>{{ login || '로그인' }}</span>
          </a>
          <button type="button" @click="toggle" :aria-label="theme === 'light' ? '다크 모드' : '라이트 모드'">
            <metric-icon :name="theme === 'light' ? 'moon' : 'sun'"></metric-icon>
          </button>
        </div>
      </div>
      <nav class="metrics-wrap" aria-label="Metrics">
        <a v-if="modes.includes('embed')" :aria-current="active === 'embed' ? 'page' : null" :href="'/' + query" @click="active === 'embed' && $event.preventDefault()">
          <metric-icon name="code"></metric-icon>리포트 만들기
        </a>
        <a v-if="modes.includes('insights')" :aria-current="active === 'insights' ? 'page' : null" :href="'/insights' + query">
          <metric-icon name="graph"></metric-icon>계정 분석
        </a>
      </nav>
    </div>`,
})
