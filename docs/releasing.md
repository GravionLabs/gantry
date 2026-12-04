# Releasing: code signing

## macOS: signing and notarization

The macOS installer (`.dmg`, and the `.app` inside it and in the update package) is signed with the team's Developer ID
Application certificate, notarized and stapled. `release.yml` asks for it with `sign-macos: true`; the shared workflow
`GravionLabs/ci/.github/workflows/tauri-app.yml@v1` and its action `tauri/installers` do the work (GravionLabs/ci#305).
This is separate from the updater key (see [updater.md](updater.md)).

## Secrets

Repository secrets, passed to the shared workflow by `secrets: inherit`:

| Secret                       | Content                                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `APPLE_CERTIFICATE`          | the Developer ID Application certificate with its private key, exported as `.p12`, base64 (`base64 -i cert.p12`) |
| `APPLE_CERTIFICATE_PASSWORD` | the password of that `.p12`                                                                                      |
| `APPLE_SIGNING_IDENTITY`     | e.g. `Developer ID Application: Name (TEAMID)`                                                                   |
| `APPLE_API_ISSUER`           | the issuer id of the App Store Connect API key                                                                   |
| `APPLE_API_KEY`              | the key id                                                                                                       |
| `APPLE_API_KEY_CONTENT`      | the text of the `.p8` file                                                                                       |

The certificate and the API key belong to the team, not to this app: the same values sign every GravionLabs app (created
in GravionLabs/poimen#791, kept in the owner's password manager). No pull request workflow reads them.

### Rotation

- Certificate (valid five years, or after a leak): create a new Developer ID Application certificate at developer.apple.com
  (Account Holder only), export a password-protected `.p12`, set `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD` and,
  when the name changed, `APPLE_SIGNING_IDENTITY` in every repository that signs. Revoke the old certificate only after a leak.
- API key: create a new team key at App Store Connect (Users and Access, Integrations, Team Keys, role Developer), set
  `APPLE_API_KEY`, `APPLE_API_KEY_CONTENT` and `APPLE_API_ISSUER`, then revoke the old key.
- `base64 -i cert.p12 | gh secret set APPLE_CERTIFICATE` and `gh secret set APPLE_API_KEY_CONTENT < AuthKey_<id>.p8`.

## Behavior

- A push to `main` and a dispatch on `main` or `release/**` sign and notarize. A dispatch on any other branch ("Gantry RC")
  builds the macOS bundle unsigned and never reads the Apple secrets.
- A signing run without the complete set of secrets fails before the build, so no unsigned macOS bundle is published.
- After the build the action runs `codesign --verify --deep --strict`, checks the hardened runtime, `xcrun stapler validate`
  and `spctl -a -vv`.

## Manual check

`gh workflow run release.yml --ref release/next`: the run is green and the verify step passes. Then on a Mac that never ran
Gantry, open the `.dmg`, copy the app and start it: no Gatekeeper warning, and `spctl -a -vv /Applications/Gantry.app` says
`accepted`, `source=Notarized Developer ID`.

## Windows

The Windows installer is not signed, so SmartScreen warns on first start.
