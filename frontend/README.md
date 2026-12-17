# Livestock Tracker — React frontend

Complete, responsive React frontend for the **Livestock Health Record and Vaccination Tracker** Flask backend you already set up. It uses your existing database, account and animal records, not an independent mock store.

## Quick start (Windows; no Node.js installation needed)

1. Extract **the entire ZIP** into a separate folder such as Downloads. Do not replace or delete your existing backend folder.
2. In VS Code, keep a terminal running your existing backend:
   ```powershell
   .\.venv\Scripts\python.exe app.py
   ```
   Run that from the existing backend folder. Check http://127.0.0.1:5000/api/health shows `status: ok`.
3. In File Explorer, open the extracted `LivestockTracker_Frontend` folder. Double-click `start_frontend.bat`.
   Alternatively open that folder in VS Code, select Terminal > New Terminal, and run:
   ```powershell
   .\start_frontend.bat
   ```
4. The frontend opens at **http://127.0.0.1:5173/**. Keep both terminals open.
5. Sign in with your existing farmer email and password. The previously registered animals and vaccination/health records should appear automatically. You can also create a new account or register a veterinarian.

The quick launcher serves the included prebuilt React files from `dist/` and forwards `/api` requests to your local Flask server at 127.0.0.1:5000. It requires only Python from your existing installation. No API key, Node.js, database reconfiguration or copying backend code is required.

### Manual frontend start

From the frontend folder:

```powershell
py -3 serve_frontend.py
```

If `py` is not recognized, use `python serve_frontend.py`. If the browser does not open automatically, visit http://127.0.0.1:5173/. Keep the command running.

If port 5173 is already used by another frontend, close that frontend first (Ctrl+C in its terminal). Do not run the Vite development server and the prebuilt launcher at the same time.

## Pages and functions

| Page | Functions |
|---|---|
| Login / register | Farmer and veterinarian accounts using the Flask API |
| Overview | Actual database counts, vaccination progress and upcoming reminders |
| Livestock | Register/search/filter; edit/delete owned animals; view profiles and records; assign veterinarian |
| Health records | Create, view, edit and delete accessible health history; record weight, observations and treatment |
| Vaccinations | Schedule and filter appointments, mark administered, edit/delete as permitted |
| Identify animal | QR PNG generation/download, camera scanning, upload QR image, manual tag or RFID lookup |
| Offline & sync | Persist cached data and pending new entries using IndexedDB; upload on reconnection |
| Settings | Update profile, phone number and opt in to SMS |

A farmer may assign a registered veterinarian by email inside an animal's details page. The veterinarian then sees that animal after login. Access is enforced by the backend. Veterinarian role is self-declared in the supplied prototype; professional identity verification is not implemented.

### Offline support

- The prebuilt app caches its static files with a service worker. Visit it once while the frontend server is available, and leave your signed-in browser tab open. Your session is stored in sessionStorage, not in the offline database.
- IndexedDB stores the last accessible snapshot and an account-specific queue of new records. Creating animals, health observations and vaccination appointments can continue while disconnected. An offline animal can also have dependent records queued.
- Reconnect/start Flask, then click **Offline & sync → Sync now** (automatic sync also runs on reconnection and periodically). Stable client IDs allow safe retries through the backend.
- Existing-record edits, deletes, veterinarian assignment and QR generation need the backend online. QR/RFID lookup can use cached tags.
- A failed upload may leave an entry pending. Review the error and discard the invalid entry, then re-enter the corrected data. Do not clear browser storage before synchronizing.
- Use a single signed-in tab. Local cache is not encrypted, so avoid shared devices. Explicit sign-out clears the account's local cache and warns before discarding unsynced entries. A session expiration preserves local queue data for re-login.
- A full offline reload requires the production build/service worker, and a prior successful visit. The Vite dev server does not register the service worker.

### QR, RFID and SMS

The QR image encodes the backend-issued animal tag, not private health records. Camera access uses browser permissions on localhost/HTTPS; image upload and manual text entry also work. RFID supports identifiers supplied by a compatible reader (e.g. keyboard-input device); no special RFID hardware driver is included. Real SMS requires the existing backend's Twilio configuration, recipient consent and running reminder worker; the frontend only manages opt-in and displays appointment reminders. Dates and vaccine names are entered from veterinary records, not automatically prescribed.

## Edit the React source (optional)

Install Node.js **20.19+** (a current LTS release is recommended), then open the extracted frontend folder in VS Code.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173/. The Vite dev server proxies /api to Flask automatically. The backend must remain running.

Or run `setup_windows.bat` once and `run_windows.bat` for subsequent development starts. Use **npm.cmd** instead of npm in PowerShell if execution-policy errors occur.

To regenerate the production build after editing:

```powershell
npm.cmd run build
npm.cmd test
```

Then run `start_frontend.bat` again. The ZIP includes the initial built `dist/`, source code, lockfile and offline-cache generator. `node_modules/` is excluded.

## Structure

```text
LivestockTracker_Frontend/
  start_frontend.bat         Quick Python launcher (prebuilt React)
  serve_frontend.py         Local static server and fixed Flask API proxy
  setup_windows.bat         Install Node dependencies (optional)
  run_windows.bat           Start Vite development server (optional)
  package.json
  package-lock.json
  vite.config.js
  .env.example
  index.html
  src/
    main.jsx
    App.jsx                  Auth, navigation and dialogs
    pages.jsx                Dashboard, livestock and records
    components.jsx           Forms, scanner and reusable components
    useWorkspace.js          Backend state, sync and offline queue
    api.js                   Flask API client
    storage.js               IndexedDB cache
    model.js                 Status, counts and offline overlay
    styles.css               Responsive green theme
  tests/model.test.js
  scripts/build-sw.mjs
  dist/                      Ready-to-run compiled React site
```

## Troubleshooting

- **Backend unavailable**: start your existing Flask app on port 5000; visit the health-check endpoint. Keep both frontend and backend terminals running.
- **Invalid credentials**: use the same account registered on your Flask database or create a new account through the website. Do not use example credentials for real accounts.
- **No livestock visible**: sign in to the owner account or have an owner assign the veterinarian.
- **Cannot start because port is in use**: stop the older frontend, or run `python serve_frontend.py --port 5174` and visit that port.
- **Changed backend port**: for prebuilt launch use `python serve_frontend.py --backend-port YOUR_PORT`. In Vite, copy `.env.example` to `.env` and set BACKEND_URL; restart Vite.
- **Offline updates not syncing**: reconnect, ensure Flask runs, check the queue and click Sync now.

## Deployment notes

The supplied launcher is intentionally local-only, for a college project/demo. For production, deploy the compiled site via HTTPS, route /api to a secured production Flask service or rebuild with VITE_API_URL, configure CORS when needed, and address the backend's production limitations (rate limiting, verification, backups, durable SMS queue and privacy/security controls). Do not publish local database files, .env files or authentication tokens.
