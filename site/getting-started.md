---
title: Getting started
description: Install Gantry, connect it to a Docker engine and take the first steps.
---

## Install

Download the installer for your platform from the [latest release](https://github.com/GravionLabs/gantry/releases/latest). Installed apps update themselves from later releases; the status bar tells you when an update is available.

| Platform | Installer                     | Notes                                                          |
| :------- | :---------------------------- | :------------------------------------------------------------- |
| Linux    | `.deb`, `.rpm` or `.AppImage` | Install with your package manager, or `chmod +x` the AppImage. |
| macOS    | `.dmg`                        | Drag Gantry to Applications.                                   |
| Windows  | `.msi` or `-setup.exe`        | Run the installer.                                             |

For Compose actions, the machine that runs Gantry needs `docker` with the Compose plugin. For SSH endpoints it needs `ssh`.

## Have an engine running

Gantry connects to an engine; it does not install one.

- **Linux:** [Docker CE](https://docs.docker.com/engine/install/), with your user in the `docker` group, or [rootless Docker](https://docs.docker.com/engine/security/rootless/).
- **macOS:** Docker Desktop, Colima or OrbStack.
- **Windows:** Docker Desktop with the WSL 2 backend. For Docker CE inside WSL2, see the user guide.

The [user guide](https://github.com/GravionLabs/gantry/blob/main/docs/user-guide.md) describes the setup of each platform and what to do when a connection fails.

## First steps

1. **Start Gantry.** It looks for engines in the usual places and lists each one as running, not running or not permitted.
2. **Choose an endpoint.** Select a running engine in the Endpoints view. If yours is not listed, add it by hand: a socket, `tcp://host:port` or `ssh://user@host`.
3. **Look at your containers.** The Containers view lists them with state, ports and stack. Open one for its details, logs and terminal.
4. **Open a stack.** The Stacks view groups the containers of each Compose project and offers its actions.
5. **Check the disk usage.** The System view shows what images, containers, volumes and the build cache take, and previews a cleanup.

## Connect to a remote host

Gantry runs your system `ssh`, so your agent, `~/.ssh/config` and jump hosts apply. Gantry stores no keys or passwords. Before you add `ssh://user@host`:

1. Unlock your key in the SSH agent (`ssh-add`).
2. Connect once in a terminal and accept the host key.
3. Check that `ssh user@host docker ps` lists containers.

Next: [the features](/features).
