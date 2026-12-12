<!--header-->
<table>
  <tr><td colspan="2"><a href="/source/templates/README.md">← Back to templates index</a></td></tr>
  <tr><th colspan="2"><h3>Cartridge GitHub</h3></th></tr>
  <tr><td colspan="2" align="center"><p>A moonlit pixel-art landscape with charcoal panels, white headings and
green contribution bars. Each enabled section gets its own numbered stage.</p>
</td></tr>
  <tr>
    <th rowspan="3">Supported features<br><sub><a href="metadata.yml">→ Full specification</a></sub></th>
    <td><a href="/source/plugins/achievements/README.md" title="🏆 Achievements">🏆</a> <a href="/source/plugins/activity/README.md" title="📰 Recent activity">📰</a> <a href="/source/plugins/anilist/README.md" title="🌸 Anilist watch list and reading list">🌸</a> <a href="/source/plugins/calendar/README.md" title="📆 Commit calendar">📆</a> <a href="/source/plugins/code/README.md" title="♐ Random code snippet">♐</a> <a href="/source/plugins/community/16personalities/README.md" title="🧠 16personalities">🧠</a> <a href="/source/plugins/community/chess/README.md" title="♟️ Chess">♟️</a> <a href="/source/plugins/community/crypto/README.md" title="🪙 Crypto">🪙</a> <a href="/source/plugins/community/fortune/README.md" title="🥠 Fortune">🥠</a> <a href="/source/plugins/community/nightscout/README.md" title="💉 Nightscout">💉</a> <a href="/source/plugins/community/poopmap/README.md" title="💩 PoopMap plugin">💩</a> <a href="/source/plugins/community/screenshot/README.md" title="📸 Website screenshot">📸</a> <a href="/source/plugins/community/splatoon/README.md" title="🦑 Splatoon">🦑</a> <a href="/source/plugins/community/stock/README.md" title="💹 Stock prices">💹</a> <a href="/source/plugins/community/tokscale/README.md" title="🎯 Tokscale">🎯</a> <a href="/source/plugins/contributors/README.md" title="🏅 Repository contributors">🏅</a> <a href="/source/plugins/discussions/README.md" title="💬 Discussions">💬</a> <a href="/source/plugins/followup/README.md" title="🎟️ Follow-up of issues and pull requests">🎟️</a> <a href="/source/plugins/gists/README.md" title="🎫 Gists">🎫</a> <a href="/source/plugins/habits/README.md" title="💡 Coding habits and activity">💡</a> <a href="/source/plugins/introduction/README.md" title="🙋 Introduction">🙋</a> <a href="/source/plugins/isocalendar/README.md" title="📅 Isometric commit calendar">📅</a> <a href="/source/plugins/languages/README.md" title="🈷️ Languages activity">🈷️</a> <a href="/source/plugins/leetcode/README.md" title="🗳️ Leetcode">🗳️</a> <a href="/source/plugins/licenses/README.md" title="📜 Repository licenses">📜</a> <a href="/source/plugins/lines/README.md" title="👨‍💻 Lines of code changed">👨‍💻</a> <a href="/source/plugins/music/README.md" title="🎼 Music activity and suggestions">🎼</a> <a href="/source/plugins/notable/README.md" title="🎩 Notable contributions">🎩</a> <a href="/source/plugins/pagespeed/README.md" title="⏱️ Google PageSpeed">⏱️</a> <a href="/source/plugins/people/README.md" title="🧑‍🤝‍🧑 People">🧑‍🤝‍🧑</a> <a href="/source/plugins/posts/README.md" title="✒️ Recent posts">✒️</a> <a href="/source/plugins/projects/README.md" title="🗂️ GitHub projects">🗂️</a> <a href="/source/plugins/reactions/README.md" title="🎭 Comment reactions">🎭</a> <a href="/source/plugins/repositories/README.md" title="📓 Featured repositories">📓</a> <a href="/source/plugins/rss/README.md" title="🗼 Rss feed">🗼</a> <a href="/source/plugins/skyline/README.md" title="🌇 GitHub Skyline">🌇</a> <a href="/source/plugins/sponsors/README.md" title="💕 GitHub Sponsors">💕</a> <a href="/source/plugins/sponsorships/README.md" title="💝 GitHub Sponsorships">💝</a> <a href="/source/plugins/stackoverflow/README.md" title="🗨️ Stack Overflow">🗨️</a> <a href="/source/plugins/stargazers/README.md" title="✨ Stargazers">✨</a> <a href="/source/plugins/starlists/README.md" title="💫 Star lists">💫</a> <a href="/source/plugins/stars/README.md" title="🌟 Recently starred repositories">🌟</a> <a href="/source/plugins/steam/README.md" title="🕹️ Steam">🕹️</a> <a href="/source/plugins/support/README.md" title="💭 GitHub Community Support">💭</a> <a href="/source/plugins/topics/README.md" title="📌 Starred topics">📌</a> <a href="/source/plugins/traffic/README.md" title="🧮 Repositories traffic">🧮</a> <a href="/source/plugins/tweets/README.md" title="🐤 Latest tweets">🐤</a> <a href="/source/plugins/wakatime/README.md" title="⏰ WakaTime">⏰</a></td>
  </tr>
  <tr>
    <td><code>👤 Users</code> <code>👥 Organizations</code> <code>📓 Repositories</code></td>
  </tr>
  <tr>
    <td><code>*️⃣ SVG</code> <code>*️⃣ PNG</code> <code>*️⃣ JPEG</code> <code>#️⃣ JSON</code></td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="https://raw.githubusercontent.com/ddarkr/github-readme-metrics/master/.github/readme/imgs/cartridge-github.png" alt=""></img>
      <img width="900" height="1" alt="">
    </td>
  </tr>
</table>
<!--/header-->

## Example workflows

<!--examples-->
```yaml
name: Profile with weekly contributions
uses: ddarkr/github-readme-metrics@master
with:
  template: cartridge-github
  filename: metrics.cartridge-github.svg
  token: ${{ secrets.METRICS_TOKEN }}
  base: header, metadata
  config_order: base.header, languages, habits, repositories, activity, lines
  plugin_languages: yes
  plugin_languages_limit: 4
  plugin_languages_details: percentage
  plugin_habits: yes
  plugin_habits_charts: yes
  plugin_repositories: yes
  plugin_repositories_pinned: 3
  plugin_activity: yes
  plugin_activity_limit: 3
  plugin_activity_timestamps: yes
  plugin_lines: yes
  plugin_lines_sections: history

```
```yaml
name: Repository overview
uses: ddarkr/github-readme-metrics@master
with:
  template: cartridge-github
  filename: metrics.cartridge-github.repository.svg
  token: ${{ secrets.METRICS_TOKEN }}
  repo: metrics
  base: header, repositories, metadata
  plugin_languages: yes
  plugin_followup: yes
  plugin_followup_sections: repositories

```
<!--/examples-->

## Layout

Use `template: cartridge-github` for the charcoal and green palette. [Cartridge](../cartridge/README.md) keeps its purple sunset with the same stage layout.

The profile header groups the last 52 weeks of contributions into seven-day totals. Each column stacks up to eight pixels relative to the busiest week. Weeks with no contributions stay blank. The chart is omitted when daily counts are unavailable.

Organization headers show members, repositories and stars. Repository headers show contributors, stars and forks for the selected repository. A dash indicates an unavailable count.

Use `config_order` to arrange the stages. Only visible stages receive a number. Include `header` in `base` for the moonlit landscape and summary, and `metadata` for the generation time. The `columns` display puts stages side by side on wider screens.

## Artwork and fonts

The landscape and icons are inline SVG. [fonts.css](fonts.css) embeds Latin WOFF2 subsets of Jersey 10 for the pixel lettering, Manrope for descriptions and IBM Plex Mono for labels and values. The file includes the copyright notices and SIL Open Font License.
