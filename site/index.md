---
title: Gantry
template: splash
head:
  - tag: title
    content: Gantry
hero:
  actions:
    - text: Download
      link: https://github.com/GravionLabs/gantry/releases/latest
      variant: primary
    - text: Getting started
      link: /getting-started
      variant: secondary
    - text: Source on GitHub
      link: https://github.com/GravionLabs/gantry
      variant: minimal
vpHero:
  name: Gantry
  text: A native desktop client for Docker engines
  tagline: Manage containers, Compose stacks, images, volumes and networks on your local engine and on remote hosts over SSH. Think Portainer without the server container, or the Docker Desktop dashboard for any engine.
  backdrop: true
  frame: true
features:
  - title: Containers
    details: Start, stop, restart, pause and remove containers, read their logs, watch CPU and memory and open a terminal.
    link: /features#containers
  - title: Compose stacks
    details: Stacks with their services and containers, up, restart, pull and down, and deployment of a Compose file.
    link: /features#compose-stacks
  - title: Images, volumes, networks
    details: See what is in use, pull images, create volumes and networks, and prune what nothing needs.
    link: /features#images-volumes-and-networks
  - title: Engine and cleanup
    details: Engine information and disk usage, with a cleanup that shows a preview before it removes anything.
    link: /features#engine-and-cleanup
  - title: Remote hosts
    details: SSH, TCP and Docker context endpoints beside the local socket. SSH uses your own keys and config.
    link: /features#remote-hosts
  - title: Light and dark
    details: Follows the system or is set by hand.
---

## What is Gantry

Gantry is a desktop app for Linux, macOS and Windows, built with Tauri and Angular. It is a client only: it connects to a Docker engine you already run and never installs or starts one. There is no server to deploy and no agent on your hosts.

| Platform | Engine                                                |
| :------- | :---------------------------------------------------- |
| Linux    | Docker CE, rootless Docker                            |
| macOS    | Docker Desktop, Colima, OrbStack                      |
| Windows  | Docker Desktop, Docker CE in WSL2                     |
| Any      | Remote hosts over SSH, TCP endpoints, Docker contexts |

Gantry is in early development. The [issues on GitHub](https://github.com/GravionLabs/gantry/issues) are its roadmap.
