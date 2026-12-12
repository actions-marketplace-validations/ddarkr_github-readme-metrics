<!--header-->
<table>
  <tr><td colspan="2"><a href="/source/plugins/README.md">← Back to plugins index</a></td></tr>
  <tr><th colspan="2"><h3>🥠 Fortune</h3></th></tr>
  <tr><td colspan="2" align="center"><p>This plugins displays a random fortune message</p>
</td></tr>
<tr><th>Authors</th><td><a href="https://github.com/lowlighter">@lowlighter</a></td></tr>
  <tr>
    <th rowspan="3">Supported features<br><sub><a href="metadata.yml">→ Full specification</a></sub></th>
    <td><a href="/source/templates/bento/README.md"><code>Bento</code></a> <a href="/source/templates/cartridge/README.md"><code>Cartridge</code></a> <a href="/source/templates/cartridge-github/README.md"><code>Cartridge GitHub</code></a> <a href="/source/templates/classic/README.md"><code>📗 Classic template</code></a> <a href="/source/templates/ticket/README.md"><code>Ticket</code></a></td>
  </tr>
  <tr>
    <td><code>👤 Users</code></td>
  </tr>
  <tr>
    <td><i>No tokens are required for this plugin</i></td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="https://github.com/lowlighter/metrics/blob/examples/metrics.plugin.fortune.svg" alt=""></img>
      <img width="900" height="1" alt="">
    </td>
  </tr>
</table>
<!--/header-->

## ➡️ Available options

<!--options-->
<table>
  <tr>
    <td align="center" nowrap="nowrap">Option</i></td><td align="center" nowrap="nowrap">Description</td>
  </tr>
  <tr>
    <td nowrap="nowrap"><h4><code>plugin_fortune</code></h4></td>
    <td rowspan="2"><p>Enable fortune plugin</p>
<img width="900" height="1" alt=""></td>
  </tr>
  <tr>
    <td nowrap="nowrap"><b>type:</b> <code>boolean</code>
<br>
<b>default:</b> no<br></td>
  </tr>
</table>
<!--/options-->

## ℹ️ Examples workflows

<!--examples-->
```yaml
name: Fortune
uses: ddarkr/github-readme-metrics@master
with:
  filename: metrics.plugin.fortune.svg
  token: NOT_NEEDED
  base: ""
  plugin_fortune: yes

```
<!--/examples-->
