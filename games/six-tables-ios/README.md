# 6 Tables for iPhone

The [6 Tables](https://claude.ai/artifact/RuXDeaqzyzuAxDZQck1XQ7) casino game, wrapped as an iPhone app with
[Capacitor](https://capacitorjs.com). It is built and uploaded to TestFlight by GitHub Actions on a GitHub-hosted Mac,
so you don't need a Mac yourself.

- Bundle ID: `com.wissa.sixtables` (in `capacitor.config.json` and `ios/App/App.xcodeproj/project.pbxproj`)
- iPhone only, iOS 16 or later. Play money only: nothing can be bought, won or cashed out.
- The game runs offline from files inside the app. Progress is saved on the device.

## What's in here

| Path | What it is |
| --- | --- |
| `www/` | The game, exported from the Claude artifact, with the Manrope font bundled in `www/fonts/` |
| `scripts/prepare-web.mjs` | Points the game at the bundled font and marks it as running in the native app. Safe to rerun |
| `ios/` | The Xcode project. `ios/App/App/CapacitorView.swift` adds iPhone haptics for the game |
| `.github/workflows/six-tables-ios-testflight.yml` (at the repository root) | Builds the app on a Mac runner and uploads it to TestFlight |

## One-time setup

1. **Join the Apple Developer Program** ($99 a year) at developer.apple.com.
2. **Register the bundle ID.** developer.apple.com > Certificates, IDs & Profiles > Identifiers > **+** > App IDs > App.
   Use the explicit bundle ID `com.wissa.sixtables`. No extra capabilities are needed.
3. **Create the app record.** App Store Connect > Apps > **+** > New App: platform iOS, name "6 Tables"
   (pick another if it's taken), bundle ID `com.wissa.sixtables`, any SKU such as `sixtables`.
4. **Create an API key.** App Store Connect > Users and Access > Integrations > App Store Connect API > **+**.
   Give it **Admin** access, so the build can create its own signing certificate and profile.
   Download the `.p8` file (Apple lets you download it only once) and note the **Key ID** and the **Issuer ID**.
5. **Find your Team ID.** developer.apple.com > Account > Membership details.
6. **Add four repository secrets** on GitHub: Settings > Secrets and variables > Actions > New repository secret.

   | Secret | Value |
   | --- | --- |
   | `APPLE_TEAM_ID` | Your 10-character Team ID |
   | `ASC_KEY_ID` | The API key's Key ID |
   | `ASC_ISSUER_ID` | The Issuer ID |
   | `ASC_KEY_P8` | The whole text of the `.p8` file, including the `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----` lines |

   Never commit the `.p8` file. `.gitignore` already excludes it.

## Build and upload

Actions tab > **6 Tables iOS: build and upload to TestFlight** > **Run workflow**. Pushing a tag such as `six-tables-v1.0.0` runs it too.
The **Run workflow** button appears only once the workflow file is on the default branch (`Master`).
A run takes about 10 to 20 minutes. Each run uses its run number as the build number, so builds never collide.

When Apple has processed the build (usually 5 to 30 minutes), it appears in App Store Connect > TestFlight.
Add yourself as an internal tester, install the TestFlight app on your iPhone and play the build.

## Submitting to the App Store

In App Store Connect, on the app's version page:

- **Screenshots** for the 6.9-inch iPhone display (1320 × 2868). TestFlight screenshots from a large iPhone work.
- **Privacy policy URL.** The 6 Tables privacy policy page can serve as this once it's shared publicly.
- **App Privacy:** the app collects no data. Progress stays on the device.
- **Age rating:** answer the simulated gambling question truthfully. It raises the rating, which is expected.
- **Review notes:** say it is play money only, with no purchases and no real-money prizes.

Then pick the TestFlight build for the version and submit for review.

## Updating the game

1. Replace the files in `www/` with the current artifact files (keep `www/fonts/`).
2. For a new App Store version, raise `MARKETING_VERSION` in `ios/App/App.xcodeproj/project.pbxproj` (for example 1.0 to 1.1).
3. Commit, then run the workflow. It reruns `scripts/prepare-web.mjs` and `npx cap sync ios` for you.

## Working on it locally (optional)

Needs Node 24 or newer. `npm install`, then `node scripts/prepare-web.mjs && npx cap sync ios`.
Opening the project in Xcode needs a Mac; you don't need one for the workflow.

## Haptics

The game calls `window.haptic()`. In the app, `CapacitorView.swift` registers a `haptic` message handler and plays
iPhone haptics: light for taps, medium for wins and streaks, a success pattern for big wins and level-ups.
In a browser, Android vibrates and iPhone Safari stays silent.
