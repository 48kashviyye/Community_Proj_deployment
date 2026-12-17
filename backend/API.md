# REST API reference

Base URL: **http://127.0.0.1:5000/api**

JSON examples below are for demonstration. Use actual dates and information supplied by the animal owner or veterinarian. All routes except `/health`, `/auth/register` and `/auth/login` require the Authorization header:

```http
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json
```

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Verify backend and database |
| POST | /auth/register | Create farmer or veterinarian account |
| POST | /auth/login | Authenticate and receive token |
| GET | /auth/me | Read current profile |
| PATCH | /auth/me | Update name, phone or SMS opt-in |
| GET | /animals | List accessible livestock |
| POST | /animals | Register livestock (farmer) |
| GET | /animals/{id} | Get one animal |
| PATCH | /animals/{id} | Edit animal (owner) |
| DELETE | /animals/{id} | Delete animal and its records (owner) |
| PUT | /animals/{id}/veterinarian | Assign/unassign veterinarian (owner) |
| GET | /animals/{id}/qr | Download QR image (PNG) |
| GET | /animals/lookup?tag=LST-... | Look up animal by unique tag |
| GET | /animals/lookup?rfid=RF-01 | Look up by RFID |
| GET | /animals/{id}/health-records | Health history |
| POST | /animals/{id}/health-records | Save health record |
| GET/PATCH/DELETE | /animals/{id}/health-records/{record_id} | Read/update/delete health record |
| GET | /animals/{id}/vaccinations | List vaccinations |
| POST | /animals/{id}/vaccinations | Schedule or record vaccination |
| GET/PATCH/DELETE | /animals/{id}/vaccinations/{record_id} | Read/update/delete vaccination |
| GET | /dashboard | Summary counts |
| GET | /reminders | Overdue and upcoming vaccination records |
| GET | /sync | Full authorized data snapshot |
| POST | /sync | Upload offline creates (1–100 per batch) |

The API returns standard HTTP status codes: 200 success, 201 created, 204 deleted, 400 invalid input, 401 missing/invalid login, 403 action forbidden, 404 missing or inaccessible, 409 conflict. Errors contain `{"error":"message"}`.

## Account examples

Register (POST /auth/register):

```json
{
  "name": "Example Farmer",
  "email": "farmer@example.com",
  "password": "ExamplePassword123!",
  "role": "farmer",
  "phone": "+919000000001",
  "sms_opt_in": false
}
```

The role can be `farmer` or `veterinarian`. Phone is optional unless opting in to SMS; enter a valid number you have permission to message. Registration and login return `{"user": {...}, "token": "..."}`. Tokens expire after 24 hours by default.

Login (POST /auth/login):

```json
{"email":"farmer@example.com","password":"ExamplePassword123!"}
```

Change SMS preference (PATCH /auth/me):

```json
{"sms_opt_in": false}
```

## Animal examples

POST /animals:

```json
{
  "name":"Lakshmi",
  "species":"Cow",
  "breed":"Jersey",
  "sex":"Female",
  "date_of_birth":"2022-05-20",
  "rfid":"RF-001",
  "notes":"Animal registered by owner"
}
```

Required: name and species. All other fields are optional. The response includes numeric `id`, generated `animal_tag`, `qr_url`, and timestamps. Use the numeric ID for subsequent routes. PATCH accepts any subset of the same editable fields; null clears optional fields. Deleting an animal permanently removes associated health and vaccination records.

Assign a registered veterinarian (PUT /animals/1/veterinarian):

```json
{"email":"vet@example.com"}
```

Use `{"email":null}` to revoke the assigned veterinarian's access. Only the owner can assign, edit, or delete the animal. The assigned veterinarian can read and create animal records and update vaccinations. Health record edits/deletions and vaccination deletion require the owner or record author.

## Health records

POST /animals/1/health-records:

```json
{
  "visit_date":"2026-01-05",
  "symptoms":"Observation entered during examination",
  "diagnosis":"Veterinarian's recorded diagnosis",
  "treatment":"Veterinarian's recorded treatment",
  "medication":"Prescription recorded by veterinarian",
  "weight_kg":320,
  "notes":"Follow-up recorded"
}
```

Only visit_date is required. Other fields are optional. PATCH accepts a subset.

## Vaccinations

POST /animals/1/vaccinations:

```json
{
  "vaccine_name":"Vaccine name from veterinary schedule",
  "due_date":"2027-01-15",
  "notes":"Schedule confirmed with veterinarian"
}
```

vaccine_name and due_date are required. Optional administered_date, next_due_date and notes can be added. Use `YYYY-MM-DD`. Example to mark administered (PATCH /animals/1/vaccinations/1):

```json
{"administered_date":"2026-12-01","next_due_date":"2027-12-01"}
```

The next due date is informational: create a **new** pending record for that date to get its own reminder. Status is computed from dates: completed, overdue, due_today or scheduled.

## QR and RFID

The QR PNG encodes only the unique animal tag (e.g. LST-...). After a QR scanner obtains this tag, call `/animals/lookup?tag=...`. For RFID, pass the identifier captured by a compatible reader to `/animals/lookup?rfid=...`. No driver for specific hardware is included. Both lookups enforce ownership/assignment.

## Offline synchronization

POST /sync accepts atomic batches of creates. Each data object must contain a stable client_id. Retries with the same client_id return the original record instead of making duplicates; do not reuse IDs for different records.

```json
{
  "operations": [
    {
      "type": "animal",
      "data": {"client_id":"animal-offline-001","name":"Gauri","species":"Goat"}
    },
    {
      "type":"health_record",
      "animal_client_id":"animal-offline-001",
      "data":{"client_id":"health-offline-001","visit_date":"2026-01-05","notes":"Offline note"}
    },
    {
      "type":"vaccination",
      "animal_client_id":"animal-offline-001",
      "data":{"client_id":"vaccine-offline-001","vaccine_name":"Vet-specified vaccine","due_date":"2027-01-15"}
    }
  ]
}
```

Instead of animal_client_id, use numeric animal_id for an existing accessible animal. The response contains results with type, created (true/false), and record. Failed batches roll back. After upload, GET /sync returns animals, health_records, vaccinations and synced_at. Replace the corresponding local cache and keep any other unsubmitted local work. An offline frontend must manage its own cache and create queue. Updates/deletions require the normal online endpoints.

## Basic frontend integration (JavaScript)

```javascript
const API = "http://127.0.0.1:5000/api";
let token; // Keep in memory for this example.

async function callApi(path, method = "GET", body) {
  const headers = {"Content-Type": "application/json"};
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(API + path, {
    method, headers, ...(body === undefined ? {} : {body: JSON.stringify(body)})
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}

async function login(email, password) {
  const result = await callApi("/auth/login", "POST", {email, password});
  token = result.token;
  return result.user;
}

// After login:
async function listAnimals() {
  return await callApi("/animals");
}

async function registerAnimal(name, species) {
  return await callApi("/animals", "POST", {name, species});
}

async function showQr(imgElement, animalId) {
  const response = await fetch(API + "/animals/" + animalId + "/qr", {
    headers: {Authorization: "Bearer " + token}
  });
  if (!response.ok) throw new Error("QR unavailable");
  const objectUrl = URL.createObjectURL(await response.blob());
  imgElement.onload = () => URL.revokeObjectURL(objectUrl);
  imgElement.onerror = () => URL.revokeObjectURL(objectUrl);
  imgElement.src = objectUrl;
}
```

Run the frontend on an allowed local origin (e.g. Vite at http://localhost:5173). Do not open local HTML as file:// for this CORS setup. Start the backend before sending requests.
