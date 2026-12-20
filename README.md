<p align="center"><img src="src-tauri/icons/icon-source.svg" width="96" alt="" /></p>

# Gantry

A native desktop client for Docker engines: manage containers, Compose stacks, images, volumes and networks, with an engine overview and guided cleanup, on your local engine and on remote hosts over SSH. Think Portainer without the server container, or the Docker Desktop dashboard for any engine.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/public/screenshots/containers-dark.png">
  <img src="site/public/screenshots/containers-light.png" alt="The container list of Gantry: six containers with image, state, ports and Compose stack">
</picture>

Gantry is a client only. It connects to an engine you already run:

| Platform | Engine                                                |
| :------- | :---------------------------------------------------- |
| Linux    | Docker CE (`/var/run/docker.sock`), rootless Docker   |
| macOS    | Docker Desktop, Colima, OrbStack                      |
| Windows  | Docker Desktop, Docker CE in WSL2                     |
| Any      | Remote hosts over SSH, TCP endpoints, Docker contexts |

> Status: early development. See the [issues](https://github.com/GravionLabs/gantry/issues) for the roadmap.

## Documentation

[Website](https://gravionlabs.github.io/gantry/): what Gantry does, with screenshots, and the first steps. Its sources are in `site/` (`pnpm --dir site dev`).

[User guide](docs/user-guide.md): install Gantry, set up an engine on Linux, macOS and Windows, connect to remote hosts over SSH and fix common problems.

## Development

Requirements: Node.js 26 with pnpm, Rust (see `rust-toolchain.toml`) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) of your platform.

```sh
pnpm install
pnpm tauri dev
```

Checks: see [AGENTS.md](AGENTS.md#verification).

### Screenshots

`pnpm screenshots [name...] [--out <dir>]` renders the app with the demo backend in headless Chromium (installed on the first run) and writes `<name>-light.png` and `<name>-dark.png` to `site/public/screenshots`. The views are in `scripts/screenshots/views.mjs`. Run it after a visible change and commit the pictures. Two runs on the same machine give the same files; fonts may differ between operating systems.

## License

Licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT) at your option.
