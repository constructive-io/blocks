# Constructive shadcn registry

<p align="center" width="100%">
  <img height="250" src="https://raw.githubusercontent.com/constructive-io/constructive/refs/heads/main/assets/outline-logo.svg" />
</p>

<p align="center" width="100%">
  <a href="https://github.com/constructive-io/blocks/actions/workflows/ci.yml">
    <img height="20" src="https://github.com/constructive-io/blocks/actions/workflows/ci.yml/badge.svg" />
  </a>
   <a href="https://github.com/constructive-io/blocks/blob/main/LICENSE"><img height="20" src="https://img.shields.io/badge/license-MIT-blue.svg"/></a>
</p>

`@constructive-io/registry` is the private workspace that builds the public
`@constructive` shadcn registry. It combines and validates items from the Blocks
docs app and the UI, Sheets, and Schema Builder packages, then generates
installable JSON under `public/r`. See [REGISTRY.md](./REGISTRY.md) for setup and
installation examples.

## Development

Run these commands from the workspace root:

| Command | What it does |
| --- | --- |
| `pnpm --filter @constructive-io/registry build` | Compiles the combined registry and validates the generated shadcn output. |
| `pnpm --filter @constructive-io/registry smoke:install` | Installs registry items into isolated consumer projects and checks that they work there. |
| `pnpm --filter @constructive-io/registry test` | Runs the registry compiler tests. |
| `pnpm --filter @constructive-io/registry clean` | Removes the generated `public/r` and `registry` directories. |
