# Agora on your phone: install, update, publish

Agora is published to GitHub Pages and installed from Safari as a home-screen app, the same way as Cthulhoo. The installed app plays fully offline and picks up new versions when they are published.

## One-time setup (Will)

1. Create an empty **public** repository named `Agora` on GitHub. Don't add a README or any other files.
2. Claude pushes this folder to it. The workflow `.github/workflows/pages.yml` then runs the tests and builds the web app.
3. In the repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
4. Re-run the workflow once from the **Actions** tab, or push anything. After about a minute the game is live at **https://woeman.github.io/Agora/**.

## Install on iPhone or iPad

1. Open **https://woeman.github.io/Agora/** in **Safari**. Other iOS browsers can't install web apps on older iOS versions.
2. Wait for the title screen. On the first visit the game stores itself for offline play, about 20 MB, so use Wi-Fi.
3. Tap **Share**, then **Add to Home Screen**, then **Add**.
4. Launch Agora from the home screen. It opens full-screen with no browser bars, in portrait or landscape.

To check offline play, turn on Airplane Mode and launch it from the home screen.

## Install on Android (Pixel and other phones, in Chrome)

1. Open **https://woeman.github.io/Agora/** in Chrome.
2. Tap **⤓ Install the app** on the title screen, then **Install**. Or use Chrome's **⋮** menu and choose **Install app** (or **Add to home screen**, then **Install**).
3. Agora appears in the app drawer and on the home screen. It opens full-screen and plays offline.

Chrome's own "Install" pop-up is decided by Chrome's usage heuristics, so it may not appear on the first visit. The title-screen button and the ⋮ menu always work. Haptics work on Android.

The title-screen button is shown only when it can do something:
- in Chrome and Edge, when the browser offers installation
- in iPhone and iPad Safari, where it explains Share, then Add to Home Screen

It hides once the game is installed or opened from the home screen.

**Desktop (Chrome or Edge):** use the install icon in the address bar.

## How updates carry through

- Every push to `main` re-runs the workflow. If the tests pass, it republishes the site. If a test fails, nothing is published and the installed app keeps the last good version.
- The installed app checks for a new version each time it comes back to the front, and every 30 minutes while it is open.
- A new version downloads in the background. Only changed files are fetched; unchanged art is reused.
- When the download is ready, a bar appears: **"A new version of Agora is ready · Restart to update"**.
  - It never appears during a debate; it waits until the debate ends.
  - **Later** dismisses it until the next launch.
- **Saves, settings and your Codex progress survive updates.** They are stored on the device and are never part of the download.

Each build's version is a hash of its contents, so republishing unchanged files never prompts an update. You can see the live version at `https://woeman.github.io/Agora/version.json`.

**If something ever looks stuck:** close the app fully (swipe it away) and reopen it. To force a clean copy, delete the home-screen icon and add it again. This also erases saves on iOS, so first use **Settings → Save data → Export save file** if your progress matters, and import it afterwards.

## What iOS does and doesn't allow for a home-screen app

- **Haptics:** iOS Safari and home-screen apps have no vibration API. The haptic events are wired up, and fire on Android and in the future native app. On iPhone, they need the native wrapper (see below).
- **Storage:** iOS can clear a web app's storage if the app goes unused for several weeks. The game asks the browser to keep its storage, and home-screen apps are treated better than open tabs, but this is not guaranteed.
- **Audio:** sound starts on the first tap, which is an iOS rule. It pauses when the app is backgrounded, and resumes on the next tap after a call or Siri.

## Publishing by hand, or elsewhere

```bash
node tools/build-web.js www      # writes www/: the game, sw.js, version.json
```

`www/` is a plain static site, so any static host works (Netlify, Cloudflare Pages, a USB stick plus `python3 -m http.server`). The service worker only runs over https or on `127.0.0.1`. On `localhost` it is off during development unless you add `?sw` to the address, and `?nosw` turns it off anywhere.

## The native app (next step, not started)

The code is already prepared for a Capacitor wrapper (iOS and Android app-store builds). `js/platform.js` uses the Haptics, App (lifecycle and back button), Preferences (durable saves), StatusBar and SplashScreen plugins when they are present.

Still to do:
- `package.json` and `capacitor.config` with `webDir: 'www'`.
- `npx cap add ios android`.
- Icons and splash screens.
- The Xcode signing steps, which need a Mac.
- App Store privacy answers: no data collected, no tracking, no network use after install.

The home-screen app needs none of this.
