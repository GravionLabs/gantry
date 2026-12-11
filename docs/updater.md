# Auto update: release side

Gantry updates itself like Nixe from the latest GitHub release, with `tauri-plugin-helix` on top of
[`tauri-plugin-updater`](https://v2.tauri.app/plugin/updater/). This page covers the release side: signed update packages and `latest.json`. The in-app update
flow is in the status bar (below).

## What a release contains

A push to `main` runs `.github/workflows/release.yml`, which calls the shared workflow
`GravionLabs/ci/.github/workflows/tauri-app.yml@v1`. Besides the installers, the release has the signed update
packages (`*.sig`) and `latest.json`. The workflow pins the URLs in `latest.json` to the release tag.

Pre-releases are not offered to a stable install: the endpoint is `releases/latest`, which GitHub resolves to the
newest release that is not a pre-release.

## Configuration

`src-tauri/tauri.conf.json`:

```json
"plugins": {
  "updater": {
    "pubkey": "<public key>",
    "endpoints": ["https://github.com/GravionLabs/gantry/releases/latest/download/latest.json"]
  }
}
```

The repository ships a placeholder for `pubkey` until the owner has generated the key (below). A release build
fails until it is replaced.

`createUpdaterArtifacts` is set only in `src-tauri/tauri.release.conf.json`. `release.yml` passes it with
`installer-args: --config src-tauri/tauri.release.conf.json`, so `tauri dev` and local builds need no key.

## Signing

Update packages are signed with a Tauri updater key pair. It is **not** the Apple certificate (see [releasing.md](releasing.md)).

1. Generate it once: `pnpm tauri signer generate -w ~/.tauri/gantry.key` (choose a password).
2. Put the content of `gantry.key.pub` into `plugins.updater.pubkey` and commit that change.
3. Set the secrets: `gh secret set TAURI_SIGNING_PRIVATE_KEY --repo GravionLabs/gantry < ~/.tauri/gantry.key` and
   `gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo GravionLabs/gantry`.
4. Keep the private key and its password in the password manager. Never commit them.

### Rotating the key

Installed apps trust the old public key only. After a change of `pubkey` they cannot verify a new release, so
rotate it only together with a release that every user installs by hand, or keep the old key. To rotate: generate
a new pair, replace `pubkey`, update both secrets, and announce the manual install in the release notes.

## Test of the first release

1. Install the previous build on each platform (Linux, macOS, Windows).
2. Merge the release PR to `main` and wait for the release.
3. Check that the release lists `*.sig` files for every platform and a `latest.json` whose URLs point to
   `releases/download/<tag>/`.
4. Check the signature with the public key, then update the installed build through the updater once the in-app
   flow exists.

## Use

The in-app side is `HxUpdateService` of `@gravionlabs/helix-app` (as in Nixe and Poimen), connected to Tauri by
[helix-tauri](https://github.com/GravionLabs/helix/blob/main/docs/HELIX-TAURI.md):

| Part                                      | Where                                  | Purpose                                                                     |
| ----------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| `provideTauriUpdater()`                   | `provideShell()`, `src/app/core/shell` | Connects the service to the plugin; without it no update is found, silently |
| `provideTauriAppInfo()`                   | `provideShell()`, `src/app/core/shell` | Reads the version and the channel before the app starts                     |
| `tauri_plugin_helix::init()`              | `src-tauri/src/lib.rs`, desktop only   | Checks, installs and restarts; registers `tauri-plugin-updater` itself      |
| `helix:allow-update-check` and `-install` | `src-tauri/capabilities/desktop.json`  | The only permissions of the plugin Gantry grants                            |

Do not register `tauri_plugin_updater` in Gantry as well: the crate sets it up, and twice is an error.

The crate is a Git dependency by tag (`src-tauri/Cargo.toml`). The tag and all `@gravionlabs/helix-*` packages have the
same version; raise them together (`src/app/app.config.spec.ts` fails otherwise).

- At startup the app checks once (`HxUpdateService.start()`) when Settings > Updates > "Check for updates automatically" is on (the default); there is no timer. **Check now** in the same page checks on request.
- `<hx-status-update>` at the right of the status bar shows nothing while idle or current. While checking, when a version
  is available, while installing and after an error it shows the state; its popover has the version, the release notes and
  **Install and restart**. The package is verified against `plugins.updater.pubkey` before it is installed.
- An error names the failed step (check, install, relaunch) and offers **Try again**.
- An RC build (identifier `dev.gravionlabs.gantry.rc`, built by a `release.yml` dispatch on a branch other than `main`
  with `src-tauri/tauri.rc.conf.json`: product name `Gantry RC`, no updater artifacts, empty endpoints) has the channel
  `rc` (`provideTauriAppInfo()` reads the identifier; the crate refuses an update as well): the status bar shows the RC badge and the
  app does not check at startup. A stable install ignores pre-releases because the endpoint is `releases/latest`.

## Manual test of an update

CI cannot run a real update, and a broken updater cannot be repaired by an update. Test it on Linux, macOS and Windows
before a release that changes the updater. The code that runs is that of the **installed** version, so the test needs two
signed builds with the change: the installed one and a newer one.

Preparation:

1. Build both versions with `--config` overlays on top of `src-tauri/tauri.release.conf.json` and the signing key
   (`TAURI_SIGNING_PRIVATE_KEY`): the older with `"version": "0.0.1"`, the newer with `"version": "0.0.2"`. Both overlays
   set `plugins.updater.endpoints` to the URL of a test `latest.json` (HTTPS), which names version `0.0.2`, its packages
   and their signatures. Never publish the test `latest.json` as a GitHub release of Gantry.
2. Install `0.0.1`: the AppImage on Linux, the `.dmg` (app moved to Applications) on macOS, the installer on Windows.

On each platform:

| Step                                                                         | Expected                                                  |
| ---------------------------------------------------------------------------- | --------------------------------------------------------- |
| Start `0.0.1`                                                                | The status bar offers `0.0.2` without a click             |
| Switch the automatic check off in Settings > Updates and restart             | The status bar stays empty                                |
| **Check now**                                                                | `0.0.2` is offered                                        |
| Disconnect the network, **Check now**                                        | An error with **Try again**, which works once reconnected |
| **Install and restart**                                                      | The progress runs, the app restarts and shows `0.0.2`     |
| **Check now** in `0.0.2`                                                     | The app is up to date                                     |
| Replace a signature in the test `latest.json` and install again from `0.0.1` | An error; `0.0.1` keeps running                           |

Also check per platform:

- **Linux:** the AppImage file itself is replaced, so it must be in a writable directory.
- **macOS:** after the restart the Dock shows one icon, and one instance runs.
- **Windows:** the installer closes the app and starts the new version.

Then install a Gantry RC build: the status bar shows the RC badge and nothing is checked at startup.
