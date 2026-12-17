# Livestock Health Record and Vaccination Tracker — Backend

A Python / Flask REST API for your college community project. It stores farmer and veterinarian accounts, livestock registration, digital health histories and scheduled vaccination records.

## 1. Quick start on Windows (recommended)

1. Extract the ZIP file.
2. Open its `LivestockTracker_Backend` folder in VS Code (**File → Open Folder**).
3. Install Python 3.10+ if needed. On the installer, choose **Add Python to PATH**. Use Python 3.12 if possible.
4. Double-click `setup_windows.bat`. Wait for **Setup complete**. This creates a virtual environment and installs the dependencies. An internet connection is needed for the initial dependency installation.
5. Double-click `run_windows.bat`. Keep its terminal open.
6. Open **http://127.0.0.1:5000/api/health** in your browser. You should see JSON similar to:
   ```json
   {"status":"ok","database":"connected","timestamp":"2026-01-01T10:00:00+05:30"}
   ```

You're done! The backend is running locally. A SQLite database is created automatically in `instance/livestock.db` and persists even after restarting the server. You can switch to MySQL later. No empty database file is included in the ZIP.

### Manual VS Code terminal setup (Windows)

Run each command in the backend folder:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe app.py
```

If `py` is not recognized, replace the first command with `python -m venv .venv`. If you already have a configured `.env`, do not overwrite it. The commands above do not need PowerShell script activation.

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python app.py
```

Press Ctrl+C to stop the server. To start again, run `python app.py` using the virtual environment, or the Windows launcher. Run the setup only once unless dependencies change.

## 2. MySQL database setup (optional)

If your project requires MySQL:

1. Install and start **MySQL Server** and open **MySQL Workbench**.
2. Open `mysql_setup.sql` as an administrator. Replace its sample password with a strong password you choose, then execute the script. It creates the database and a restricted application user.
3. Open `.env` and set the database URL to your actual values:

```ini
DATABASE_URL=mysql+pymysql://livestock_user:YOUR_PASSWORD@localhost:3306/livestock_tracker?charset=utf8mb4
```

   URL-encode special characters in the password (for example, an @ becomes %40). Keep `.env` private; never commit it to GitHub.

4. Restart the Flask backend. It creates the tables automatically. Check `/api/health` again.
5. Use `SHOW TABLES;` in Workbench to inspect the four tables. `schema_mysql.sql` documents their generated structure; running it manually is not required.

Changing the database URL selects a different database; existing SQLite data is **not automatically migrated**. Start with MySQL if you want to collect records there from the beginning.

## 3. Try the APIs

- A ready-to-import Postman collection is included as `LivestockTracker.postman_collection.json`.
- Import it into Postman. Execute **Register farmer**, then **Login farmer** (register once).
- Run **Register animal**, **Add health record**, **Schedule vaccination**, **Dashboard** and **Upcoming/overdue reminders** in order.
- The collection automatically stores the bearer token, generated animal ID and vaccination ID for later requests.
- Read `API.md` for endpoint details, JSON bodies and frontend integration examples.

The base URL is `http://127.0.0.1:5000/api`. JSON requests must include `Content-Type: application/json`. Protected routes need `Authorization: Bearer YOUR_TOKEN`.

### Core features

- Farmer and veterinarian registration, password hashing and expiring access tokens.
- Owner-controlled veterinarian assignment; records isolated from unrelated accounts.
- Create, view, edit and delete animal details and health records.
- Vaccination scheduling, administered dates, due/overdue/completed statuses and dashboard counts.
- Unique animal IDs and downloadable QR images. Scan the tag text and look up that tag through the API.
- RFID identifier storage and lookup; a physical RFID reader or mobile app must supply the scanned value.
- SMS opt-in, reminder preview and optional live Twilio sending.
- Offline creation sync with stable client IDs, atomic batch upload and an authorized full snapshot.
- SQLite by default; MySQL optional.

Vaccination names and dates are entered from the farmer/veterinarian's records, not automatically prescribed. `next_due_date` is stored as a reference; create a new scheduled vaccination record to enable reminders for that follow-up. Record review and confirmation should remain with the responsible veterinarian.

## 4. Enable SMS reminders (optional)

By default, no SMS messages are sent. For a safe local demonstration:

```powershell
.\.venv\Scripts\python.exe reminder_worker.py --once --preview
```

This checks pending vaccinations that are overdue or within the configured reminder window (default 7 days), for farmers who opted in and supplied a phone number. Preview messages are printed to the terminal without marking them sent.

For real messaging, configure your own Twilio account credentials and sender number in `.env` (check that your provider supports delivery to the intended recipient):

```ini
TWILIO_ACCOUNT_SID=YOUR_ACCOUNT_SID
TWILIO_AUTH_TOKEN=YOUR_AUTH_TOKEN
TWILIO_FROM_NUMBER=+YOUR_SENDER_NUMBER
REMINDER_DAYS=7
REMINDER_INTERVAL_MINUTES=60
```

Run `reminders_windows.bat` in a separate terminal from the API; it checks immediately and repeats on the configured interval. On macOS/Linux use `python reminder_worker.py`. Keep only **one** worker running. Successful submissions are marked to avoid normal repeat sending; actual delivery is handled by the provider. A crash immediately after submission or a database failure can produce duplicate messages, so this is a project prototype, not guaranteed exactly-once messaging. Run with `--preview` to ensure no live messages are sent. Delivery may incur provider charges; use consented numbers only.

## 5. Offline functionality and frontend

The backend supports two sync endpoints; it cannot receive requests from a device while the device has no connection. Your frontend must store a local cache and a queue of new records (e.g. in IndexedDB), generate stable client IDs using `crypto.randomUUID()`, upload when online, and refresh from `GET /api/sync`. See the example in `API.md`.

The batch endpoint supports **creates only**, not offline edits/deletions. Online edit/delete requests use the ordinary REST routes. The supplied ZIP is the backend; the frontend, offline browser storage, QR-camera scanning and RFID hardware adapter are not included.

Frontend applications can connect from the local origins specified in `.env`. Add a new origin if your frontend uses another domain or port. For QR images use a bearer-authenticated fetch and create a temporary object URL from the response blob.

## 6. Project files

| File | Purpose |
|---|---|
| app.py | Server, configuration and database initialization |
| models.py | Database table definitions |
| routes.py | All REST API routes, validation and access checks |
| auth.py | Password hashing and bearer authentication |
| validation.py | Input validation |
| reminder_worker.py | SMS preview and scheduled reminder checks |
| requirements.txt | Python dependencies |
| .env.example | Editable configuration template |
| mysql_setup.sql | Database and application-user setup |
| schema_mysql.sql | MySQL table/index definitions |
| setup_windows.bat | Install dependencies |
| run_windows.bat | Start server |
| reminders_windows.bat | Start reminder worker |
| API.md | Endpoint reference and examples |
| LivestockTracker.postman_collection.json | Example API requests |
| tests/test_api.py | Automated integration tests |
| .gitignore | Prevent local credentials/database from being committed |

## 7. Test and deployment notes

Run the automated tests:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Tests use temporary in-memory SQLite databases, so they do not change your real data. The test suite covers authentication, data isolation, QR PNG generation, RFID lookup, CRUD, vaccination completion, sync retry and rollback behavior, validation and mocked SMS delivery.

This is a **local college-project prototype**. SQLite APIs and mocked SMS are tested; live MySQL and live SMS require your own services and have not been verified against them. For a public deployment use a production WSGI server (application factory: `app:create_app()`), HTTPS, a secret managed by the host, restricted CORS, rate limiting, verified veterinarian identities, account recovery/revocation, backups, monitoring, migrations, a durable reminder queue and an appropriate privacy policy. Veterinarian registration here is self-declared, and access still requires a farmer to assign that veterinarian. Do not use the local Flask development server as a public production server.
