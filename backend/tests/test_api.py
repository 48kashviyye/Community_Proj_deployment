"""Integration tests using a fresh, isolated SQLite database per case."""
import unittest
from datetime import date, timedelta
from unittest.mock import patch
from app import create_app
from models import db, Vaccination
from reminder_worker import run_reminders


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test-secret",
                               "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"})
        self.client = self.app.test_client()
        self.farmer = self.register("farmer", "farmer@example.com")
        self.vet = self.register("veterinarian", "vet@example.com")
        self.other = self.register("farmer", "other@example.com")
        self.headers = {"Authorization": "Bearer " + self.farmer["token"]}
        self.vet_headers = {"Authorization": "Bearer " + self.vet["token"]}
        self.other_headers = {"Authorization": "Bearer " + self.other["token"]}
        self.day = date.today().isoformat()

    def register(self, role, email):
        response = self.client.post("/api/auth/register", json={
            "name": role, "email": email, "role": role,
            "password": "Test-password-123", "phone": "+919000000001", "sms_opt_in": True})
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()

    def create_animal(self):
        response = self.client.post("/api/animals", headers=self.headers,
                                    json={"name": "Lakshmi", "species": "Cow", "rfid": "RF-001"})
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()

    def test_health_and_auth(self):
        self.assertEqual(self.client.get("/api/health").get_json()["database"], "connected")
        self.assertEqual(self.client.get("/api/animals").status_code, 401)
        bad = self.client.post("/api/auth/login", json={"email": "farmer@example.com", "password": "wrong"})
        self.assertEqual(bad.status_code, 401)
        login = self.client.post("/api/auth/login", json={"email": "farmer@example.com",
                                                         "password": "Test-password-123"})
        self.assertEqual(login.status_code, 200)
        self.assertNotIn("password_hash", login.get_json()["user"])
        self.assertEqual(self.client.get("/api/auth/me", headers=self.headers).status_code, 200)

    def test_crud_and_access(self):
        animal = self.create_animal()
        base = f"/api/animals/{animal['id']}"
        self.assertEqual(self.client.get(base, headers=self.other_headers).status_code, 404)
        self.assertEqual(self.client.get(base, headers=self.vet_headers).status_code, 404)
        self.assertEqual(self.client.put(base+"/veterinarian", headers=self.headers,
                                         json={"email": "vet@example.com"}).status_code, 200)
        self.assertEqual(self.client.get(base, headers=self.vet_headers).status_code, 200)
        self.assertEqual(self.client.patch(base, headers=self.vet_headers, json={"name": "X"}).status_code, 403)
        self.assertEqual(self.client.patch(base, headers=self.headers, json={"breed": "Jersey"}).status_code, 200)
        qr = self.client.get(base+"/qr", headers=self.headers)
        self.assertEqual(qr.mimetype, "image/png")
        self.assertTrue(qr.data.startswith(b"\x89PNG"))
        for key, value in [("tag", animal["animal_tag"]), ("rfid", "RF-001")]:
            self.assertEqual(self.client.get("/api/animals/lookup", query_string={key: value},
                                             headers=self.headers).get_json()["id"], animal["id"])
        health = self.client.post(base+"/health-records", headers=self.vet_headers,
                                  json={"visit_date": self.day, "symptoms": "Recorded observation", "weight_kg": 320})
        self.assertEqual(health.status_code, 201, health.get_json())
        hbase = base + "/health-records/" + str(health.get_json()["id"])
        self.assertEqual(self.client.patch(hbase, headers=self.vet_headers, json={"notes": "Updated"}).status_code, 200)
        self.assertEqual(len(self.client.get(base+"/health-records", headers=self.headers).get_json()), 1)
        vaccine = self.client.post(base+"/vaccinations", headers=self.headers,
                                   json={"vaccine_name": "Test appointment", "due_date": self.day})
        self.assertEqual(vaccine.status_code, 201, vaccine.get_json())
        self.assertEqual(len(self.client.get("/api/reminders", headers=self.headers).get_json()), 1)
        self.assertEqual(self.client.get("/api/dashboard", headers=self.headers).get_json()["total_animals"], 1)
        vbase = base + "/vaccinations/" + str(vaccine.get_json()["id"])
        completed = self.client.patch(vbase, headers=self.vet_headers, json={"administered_date": self.day})
        self.assertEqual(completed.get_json()["status"], "completed")
        self.assertEqual(self.client.get("/api/reminders", headers=self.headers).get_json(), [])
        self.assertEqual(self.client.delete(base, headers=self.headers).status_code, 204)
        self.assertEqual(self.client.get("/api/sync", headers=self.headers).get_json()["health_records"], [])

    def test_sync_retries_and_rollback(self):
        batch = {"operations": [
            {"type": "animal", "data": {"client_id": "a1", "name": "Gauri", "species": "Goat"}},
            {"type": "health_record", "animal_client_id": "a1",
             "data": {"client_id": "h1", "visit_date": self.day, "notes": "Offline observation"}},
            {"type": "vaccination", "animal_client_id": "a1",
             "data": {"client_id": "v1", "vaccine_name": "Example", "due_date": self.day}},
        ]}
        first = self.client.post("/api/sync", headers=self.headers, json=batch)
        self.assertEqual(first.status_code, 200, first.get_json())
        self.assertTrue(all(r["created"] for r in first.get_json()["results"]))
        second = self.client.post("/api/sync", headers=self.headers, json=batch)
        self.assertTrue(all(not r["created"] for r in second.get_json()["results"]))
        snap = self.client.get("/api/sync", headers=self.headers).get_json()
        self.assertEqual([len(snap[k]) for k in ("animals", "health_records", "vaccinations")], [1, 1, 1])
        failed = self.client.post("/api/sync", headers=self.headers, json={"operations": [
            {"type": "animal", "data": {"client_id": "a2", "name": "Test", "species": "Cow"}},
            {"type": "unknown", "data": {"client_id": "bad"}}
        ]})
        self.assertEqual(failed.status_code, 400)
        self.assertEqual(len(self.client.get("/api/animals", headers=self.headers).get_json()), 1)

    def test_validation_and_rfid_conflict(self):
        animal = self.create_animal()
        res = self.client.post("/api/animals", headers=self.headers,
                               json={"name": "Another", "species": "Cow", "rfid": "RF-001"})
        self.assertEqual(res.status_code, 409)
        bad = self.client.post(f"/api/animals/{animal['id']}/health-records", headers=self.headers,
                               json={"visit_date": "bad"})
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.client.post("/api/animals", headers=self.vet_headers,
                                         json={"name": "Test", "species": "Cow"}).status_code, 403)

    def test_reminder_preview_and_mock_delivery(self):
        from unittest.mock import Mock
        animal = self.create_animal()
        response = self.client.post(f"/api/animals/{animal['id']}/vaccinations", headers=self.headers,
                        json={"vaccine_name": "Example", "due_date": self.day})
        rid = response.get_json()["id"]
        self.assertEqual(run_reminders(self.app, preview=True)["previewed"], 1)
        with self.app.app_context():
            self.assertIsNone(db.session.get(Vaccination, rid).reminder_sent_at)
        fake = Mock()
        with patch.dict("os.environ", {"TWILIO_FROM_NUMBER": "+15555550100"}):
            self.assertEqual(run_reminders(self.app, client=fake)["sent"], 1)
            self.assertEqual(run_reminders(self.app, client=fake)["sent"], 0)
        fake.messages.create.assert_called_once()


if __name__ == "__main__":
    unittest.main()
