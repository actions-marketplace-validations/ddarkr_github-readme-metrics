<h1 align="center">GitHub Readme Metrics</h1>
<p align="center">Turn your GitHub activity into a profile card that updates itself.</p>
<p align="center"><a href="#quickstart">Quickstart</a> · <a href="https://github.com/ddarkr">Live profile</a> · <a href="./source/templates/README.md">Templates</a> · <a href="./source/plugins/README.md">Plugins</a></p>

![Four views of the same GitHub activity, from a moonlit pixel landscape to a boarding pass](./.github/readme/imgs/showcase.png)

## Pick a style

Set `template` in your workflow to switch styles. Select a name for the full report and example configuration.

[Cartridge GitHub](./source/templates/cartridge-github/README.md) · [Bento](./source/templates/bento/README.md) · [Ticket](./source/templates/ticket/README.md) · [Cartridge](./source/templates/cartridge/README.md)

## Quickstart

1. In your profile repository, save a classic personal access token as the `METRICS_TOKEN` Actions secret. [Check permissions](./.github/readme/partials/documentation/setup/action.md).
2. Create `.github/workflows/metrics.yml` with this workflow.

```yaml
name: Profile metrics
on:
  workflow_dispatch:
  schedule:
    - cron: "0 0 * * *"

permissions:
  contents: write

jobs:
  profile:
    runs-on: ubuntu-latest
    steps:
      - uses: ddarkr/github-readme-metrics@v1
        with:
          token: ${{ secrets.METRICS_TOKEN }}
          filename: github-metrics.svg
          template: cartridge-github
          base: header, metadata
          plugin_languages: yes
          plugin_habits: yes
          plugin_habits_charts: yes
```

3. Run **Actions → Profile metrics → Run workflow**. Once the SVG appears, embed it in your profile README.

```md
![My GitHub activity](./github-metrics.svg)
```

The card refreshes daily at midnight UTC. For reproducible builds, pin the Action to a commit SHA and set `use_prebuilt_image: no`.

## Make it yours

Show your [pinned projects](./source/plugins/repositories/README.md), [Koito listening history](./source/plugins/music/README.md#-koito) or [Tokscale usage](./source/plugins/community/tokscale/README.md). Set `config_order` to put your favorite section first.

[Plugin compatibility](./.github/readme/partials/documentation/compatibility.md) · [Organization reports](./.github/readme/partials/documentation/organizations.md) · [Local editor](./.github/readme/partials/documentation/setup/local.md) · [Docker](./.github/readme/partials/documentation/setup/docker.md) · [Self-hosting](./.github/readme/partials/documentation/setup/web.md)

## Contributing

[Report a bug or suggest a feature](https://github.com/ddarkr/github-readme-metrics/issues/new/choose).

Read the [contribution guide](./CONTRIBUTING.md) and [architecture overview](./ARCHITECTURE.md) before opening a [pull request](https://github.com/ddarkr/github-readme-metrics/pulls). For sensitive reports, see [Security](./SECURITY.md).

## License and upstream attribution

This maintained fork remains available under the MIT License. The original copyright notice is preserved:

```
MIT License
Copyright (c) 2020-present lowlighter
```

See [LICENSE](./LICENSE) for the full terms and [lowlighter/metrics](https://github.com/lowlighter/metrics) for the upstream project.
