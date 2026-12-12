# Clean Your TV Manager

Clean Your TV Manager is a local web app for guiding people through TV setup and management. The interface uses **React, TypeScript, Tailwind CSS and Vite**, with global CSS and GSAP animations. A **Python / FastAPI** service checks supported tools on the computer. It is a web app, not a desktop or mobile app.

The project builds on [Gathin's CleanYourTV](https://github.com/Gathin23/cleanyourtv), including its original Android TV launcher and tools, under the [MIT license](../../LICENSE). This manager is maintained separately. The original files remain outside `manager/` so upstream updates can be reviewed and incorporated manually; they are not applied automatically.

> **Preview and disclaimer:** Computer checks and the interface work, but the manager cannot yet discover or connect to a TV, install or change the launcher, transfer wallpapers, back up a TV, or restore it. Demo results are fictional, and a draft is not evidence of changes to a TV. Do not rely on this preview to make or undo TV changes. The upstream project has its own separate instructions and tools; its capabilities are not automatically available through this manager.

## What you need

- A Windows laptop or desktop, a modern browser, and an internet connection for the initial dependency downloads. The interface adapts to phone screens, but running the service on a phone is unsupported.
- [Python 3.11 or newer](https://www.python.org/downloads/windows/) and [Node.js 24.12 or newer](https://nodejs.org/en/download), including npm. Restart the terminal after updating PATH.
- For the friendly address and one-click startup, [Laravel Herd for Windows](https://herd.laravel.com/windows). You can also start the services manually without Herd, as described below.
- Android tools are **not needed to open the app**. The wizard checks Python and ADB for an existing installation; a new launcher build also calls for JDK 17, Android SDK Platform 34 and Build Tools 34.0.0. These checks do not mean the manager can build or install the launcher yet.

## Start the manager on Windows

1. Install and start Laravel Herd. Configure the friendly address **once** in PowerShell:

   ```powershell
   herd proxy cleanyourtv-manager http://127.0.0.1:5187 --secure
   ```

2. Open the cloned repository folder and double-click **Start Manager.cmd**. On first use, it creates `manager/.venv` and installs the Python and frontend dependencies. This requires an internet connection.
3. The browser opens **https://cleanyourtv-manager.test/**. Keep the launcher window open while using the manager. Press **Ctrl+C** there to stop the services started by that window; an already-running healthy service is reused.

If startup fails, check the message in the launcher window and the logs in `manager/.runtime/`. The Python environment and runtime logs are not committed to Git.

### Start manually without Herd

Run these commands from the repository root in PowerShell. The first block prepares dependencies and starts the local checker:

```powershell
py -3 -m venv .\manager\.venv
.\manager\.venv\Scripts\python.exe -m pip install -r .\manager\backend\requirements.txt
Set-Location .\manager
.\.venv\Scripts\python.exe -m backend --dev
```

If `py` is unavailable, use `python -m venv .\manager\.venv` for the first command instead.

Open a **second** PowerShell window at the repository root for the website:

```powershell
Set-Location .\manager\frontend
npm.cmd ci
npm.cmd run dev
```

Open **http://127.0.0.1:5187/** yourself if Vite tries to open the Herd address. Keep both windows open and press **Ctrl+C** in each to stop them. Vite forwards `/api` requests to the checker on loopback port 5188. Do not expose these services to the network. Browser preferences and drafts are specific to the address used, so the Herd and loopback addresses have separate saved data.

For a built UI without Vite, run `npm.cmd run build` in `manager/frontend`, stop the development services, then run `.\.venv\Scripts\python.exe -m backend` from `manager`. It serves the UI and API on `http://127.0.0.1:5187/`.

## What works

- **Computer checks:** start automatically one second after entering the relevant screen. Python, ADB, JDK 17 and exact SDK files receive individual results. Existing TVs need only the first two. The checker uses `adb version`, `java --version`, `javac --version` and local file inspection. It never runs `adb devices`, starts a TV connection, scans a network, builds a launcher or calls upstream device scripts. Each failed tool opens numbered installation help with official links. Recheck after installing; restart the manager after environment changes.
- **New-TV workflow:** eleven stages, with wallpaper selection/sync in Step 9, personalization in Step 10 and final security instructions in Step 11. Preparation accepts a remote or a working independent alternative. Debugging instructions appear before connection in Step 3. Discovery and manual entry share fields, placeholders and explanations; selecting a demo discovery result fills them in. Continue stays clickable, displays errors beside unfinished sections, focuses/scrolls to the first error and shows a brief alert.
- **Existing TVs:** My devices starts with a device list and two connection/setup actions. A selected or existing TV follows four focused stages: Check computer, Connect and verify, Review and import, Manage TV. Only the current stage is visible, with Back and return-to-list navigation. Wallpaper management, personalization and nickname editing open from Manage TV; a saved TV nickname can also be edited on the device list. Connection guidance explains current addresses/ports and fresh authorization without reinstalling the launcher. Real mode has no invented device records or TV inventory. Demo devices support editable nicknames.
- **Draft app choices:** Step 6 explains checked/unchecked categories and offers searchable individual app examples in Demo mode. Disable/Enable proposals can be reversed before review; protected examples stay enabled. App choices appear in the review but remain in tab memory. No package operation is performed.
- **Installation and recovery guidance:** Step 7 separates copying the app to the TV, opening a temporary trial and choosing the default Home screen later. Signing-key mismatches use plain English. The new default is visibly unavailable until the demo control checks work; Real mode cannot change it. Step 8 provides a four-part recovery guide and an editable problem-specific help prompt. Automatic restore is disabled because no verified operation history or backup exists.
- **Wallpapers:** 139 bundled images from 28 themes, with creator/license links. Step 9 embeds the shared library. The import dialog accepts JPEG/PNG/WebP files, file drops and folders through the folder picker. Recommendation: 300 KB or less, preferably 16:9; maximum accepted size: 10,485,760 bytes (about 10.49 MB). Files are signature-checked, hashed for duplicate detection and decoded sequentially. No original is resized or overwritten. A sticky count warns near/at **100 active wallpapers total per TV**, while the library may be larger. Review sync shows a proposal; actual sync remains disabled. Real mode cannot infer removals without a TV inventory.
- **TV personalization:** Step 10 and My devices use the same panel. Home screen and Screensaver have separate views, with a sample image selector and thumbnails from the selected collection (or labelled sample images when none is selected). Previewing another image never changes the collection or selects a permanent TV wallpaper. Home wallpaper visibility, darkening, dock opacity, rotation and layout are separate from the launcher clock's wallpaper, darkening, glow, shortcut and Home-only idle timer. Clock format applies to both. Advanced controls are collapsed initially. The sample is approximate; Android's system screensaver selection/timer and standby are not represented as launcher settings. A grouped review precedes a Demo settings sync; real syncing remains unavailable.
- **Background sync UI:** Demo wallpaper and settings jobs belong to the app, not a page. The tracker remains visible when navigating and identifies the target TV. Jobs for one TV run in order; other TVs can progress independently. A failed job holds later jobs for that TV. Retry restarts the simulation; cancelling a wallpaper job also cancels its queued settings jobs. Reviewed payloads are captured, so later edits do not change queued jobs. Step 11 withholds debugging-shutdown instructions until pending/failed jobs are resolved. Finished activity can be dismissed without discarding demo inventory. Simulation progress is never presented as a real transfer.
- **Appearance and help:** existing dark/light/system controls, Bruno Ace SC and Chiron GoRound TC, credited welcome images, GSAP orbit/carousel and Heroicons remain. Styles are global. Task-specific AI prompts are editable; Copy uses your current edits and Open ChatGPT opens a separate page without sending the prompt. No AI agent or API is connected.

## Real, Demo and Skip

Real is the default every time the page loads. In **Settings > Local development**, choose Demo to review fictional tool/device outcomes. Switching mode clears connection and operation results and the Demo queue; imported images remain in the tab. Demo selections and Real selections are separate. Demo is never real TV evidence.

The bottom-of-step Skip button is available only in a development build on localhost, 127.0.0.1 or the configured local Herd domain. It labels the stage Skipped and allows navigation without inventing a pass. It does not authorize an operation. Production builds hide both the mode switch and Skip. The API rejects extra fields such as `skip` or arbitrary commands.

Real computer checks work now. Real TV discovery, pairing, connections, identity/compatibility inspection, app inventory, backup, installation, changes to Home, wallpaper transfers and restore do not. Their controls stay unavailable or their results stay Not run. The upstream tools exist, but the manager adapters and durable recovery protections still need implementation.

## Storage, privacy and interruption

Appearance, demo nicknames, a validated wizard draft and per-device personalization drafts can be saved in browser storage. Personalization values are validated against the supported upstream keys/ranges; they are choices, not current-TV readings or applied-operation evidence. The draft saves choices, never addresses, pairing secrets or successful-operation claims. Resuming invalidates connection, installation, backup and control results. No TV operation automatically resumes.

Imported image bytes, proposed collections, individual-app choices and Demo jobs remain in tab memory. Reloading/closing the tab or switching mode discards jobs; a browser warning is requested while they are unfinished. The queue does not resume after a restart. Navigating between screens preserves them; closing/reloading loses them. Keep original image files. Browser imports do not reveal their absolute source path and never upload images or make them public. Trash retains a local image for Restore until reload and never changes originals or TV contents.

The planned persistent library, private device records and verified backups belong in the computer user's data directory outside the checkout. They are **not implemented**. People sharing an OS account can access its files. There is no shared online gallery.

A future TV operation needs a durable journal, verified identity, a pre-change record, a supported undo plan and result verification. After an interruption, inspect what actually completed before retrying. UI confirmations and an AI response do not establish recovery. A settings record is not a full firmware backup; a TV that cannot boot may require its manufacturer's support.

Transfers are intended to be explicit, not continuous photo synchronization. At the 300 KB recommendation, 100 images are around 30 MB. The current upstream theme tool can replace an entire collection; transfer speed, staging and recovery on real hardware have not been measured for this manager.

## Computer and phone support

Windows laptops/desktops are the runtime target. The UI adapts to phones, but running the Python service and Android build/transport tools directly on a phone is unsupported. Other computer platforms are unvalidated. A phone's loopback URL refers to the phone, not the laptop; this service is not opened to the local network for mobile access.

## Files

| Area | Purpose |
|---|---|
| Checkout `Start Manager.cmd`, `manager/scripts/start-manager.ps1` | One-click startup, prerequisite help and process ownership |
| `manager/backend/` | Loopback API, same-origin/session checks, read-only readiness probes, pinned dependencies |
| `src/api.ts`, `src/requirementGuides.ts` | Validated readiness response and numbered installation instructions |
| `src/components/DevelopmentContext.tsx`, `src/development.ts` | Local development mode guard |
| `src/components/TVConnection.tsx`, `ConnectionChecks.tsx`, `ExistingDeviceSetup.tsx` | Connection instructions, shared fields and existing-TV route |
| `src/components/AppInventory.tsx`, `RecoveryPanel.tsx` | Draft package choices and recovery guidance |
| `src/pages/`, `src/setupContent.ts`, `src/workflow.ts` | Screens and eleven-stage new-TV workflow |
| `src/components/WallpaperLibraryContext.tsx`, `src/wallpapers.ts` | Shared image imports, validation and collections |
| `src/personalization.ts`, `src/components/PersonalizationPanel.tsx` | Validated per-device drafts and separate Home/screensaver samples |
| `src/sync.ts`, `src/components/SyncContext.tsx`, `SyncStatus.tsx` | Per-TV Demo queue and shared progress, failure, retry and cancel UI |
| `src/styles.css` | All global styling, theme tokens and responsive rules |
| `public/` | Licensed fonts, theme images, image credits and Heroicons license |

## Run the manager tests

These commands run the manager's automated checks without connecting to a TV. First install the dependencies as shown above. From the repository root, run the frontend tests:

```powershell
Set-Location .\manager\frontend
npm.cmd test
```

In a separate PowerShell window at the repository root, run the Python checker tests:

```powershell
Set-Location .\manager
.\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
```

To check the production frontend build, run `npm.cmd run build` from `manager/frontend`. These checks do not establish that real TV operations or recovery work. The upstream project's separate test instructions appear in its own documentation.
