"""JSON API: accounts, livestock, health, vaccines, identification and sync."""
from datetime import datetime, timedelta
from io import BytesIO
from uuid import uuid4
from zoneinfo import ZoneInfo
import qrcode
from flask import Blueprint, current_app, g, jsonify, request, send_file
from sqlalchemy import or_
from models import db, User, Animal, HealthRecord, Vaccination, now
from auth import login_required, issue_token, hash_password, verify_password
from validation import ApiError, json_body, string, day, email, phone, boolean, weight

api = Blueprint("api", __name__)


def today():
    return datetime.now(ZoneInfo(current_app.config["APP_TIMEZONE"])).date()


def visible_animals():
    return Animal.query.filter(or_(Animal.owner_id == g.user.id, Animal.vet_id == g.user.id))


def animal_or_404(animal_id):
    animal = visible_animals().filter(Animal.id == animal_id).first()
    if animal is None:
        raise ApiError("Animal not found.", 404)
    return animal


def owner_only(animal):
    if animal.owner_id != g.user.id:
        raise ApiError("Only the animal's owner can do this.", 403)


def health_or_404(animal, record_id):
    record = HealthRecord.query.filter_by(id=record_id, animal_id=animal.id).first()
    if record is None:
        raise ApiError("Health record not found.", 404)
    return record


def vaccine_or_404(animal, record_id):
    record = Vaccination.query.filter_by(id=record_id, animal_id=animal.id).first()
    if record is None:
        raise ApiError("Vaccination not found.", 404)
    return record


@api.post("/auth/register")
def register():
    data = json_body()
    user_email = email(data)
    password = data.get("password")
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        raise ApiError("password must be 8–128 characters.")
    role = string(data, "role", True, 20).lower()
    if role not in ("farmer", "veterinarian"):
        raise ApiError("role must be farmer or veterinarian.")
    if User.query.filter_by(email=user_email).first():
        raise ApiError("Email already registered.", 409)
    number = phone(data)
    opt_in = boolean(data, "sms_opt_in")
    if opt_in and not number:
        raise ApiError("A phone number is required for SMS reminders.")
    user = User(name=string(data, "name", True, 120), email=user_email,
                phone=number, password_hash=hash_password(password), role=role, sms_opt_in=opt_in)
    db.session.add(user)
    db.session.commit()
    return jsonify(user=user.public(), token=issue_token(user)), 201


@api.post("/auth/login")
def login():
    data = json_body()
    user = User.query.filter_by(email=email(data)).first()
    password = data.get("password")
    if not isinstance(password, str) or len(password) > 128 or not user or not verify_password(user, password):
        raise ApiError("Incorrect email or password.", 401)
    return jsonify(user=user.public(), token=issue_token(user))


@api.get("/auth/me")
@login_required
def me():
    return jsonify(g.user.public())


@api.patch("/auth/me")
@login_required
def update_me():
    data = json_body()
    if "name" in data:
        g.user.name = string(data, "name", True, 120)
    if "phone" in data:
        g.user.phone = phone(data)
    if "sms_opt_in" in data:
        g.user.sms_opt_in = boolean(data, "sms_opt_in")
    if g.user.sms_opt_in and not g.user.phone:
        raise ApiError("A phone number is required for SMS reminders.")
    db.session.commit()
    return jsonify(g.user.public())


def set_animal(animal, data, creating=False):
    for key, limit in (("name", 120), ("species", 80), ("breed", 100), ("sex", 20),
                       ("rfid", 120), ("notes", 5000)):
        if creating or key in data:
            setattr(animal, key, string(data, key, key in ("name", "species"), limit))
    if creating or "date_of_birth" in data:
        animal.date_of_birth = day(data, "date_of_birth")
        if animal.date_of_birth and animal.date_of_birth > today():
            raise ApiError("date_of_birth cannot be in the future.")
    if creating or "rfid" in data:
        if animal.rfid and Animal.query.filter(Animal.rfid == animal.rfid,
                                                Animal.id != (animal.id or 0)).first():
            raise ApiError("RFID is already registered.", 409)


def create_animal(data):
    if g.user.role != "farmer":
        raise ApiError("Only farmer accounts can register animals.", 403)
    client_id = string(data, "client_id", max_len=80)
    if client_id:
        existing = Animal.query.filter_by(owner_id=g.user.id, client_id=client_id).first()
        if existing:
            return existing, False
    animal = Animal(owner_id=g.user.id, animal_tag="LST-" + uuid4().hex.upper(),
                    client_id=client_id)
    set_animal(animal, data, creating=True)
    db.session.add(animal)
    db.session.flush()
    return animal, True


@api.get("/animals")
@login_required
def animals_list():
    animals = visible_animals().order_by(Animal.id.desc()).all()
    return jsonify([a.public() for a in animals])


@api.post("/animals")
@login_required
def animals_create():
    animal, created = create_animal(json_body())
    db.session.commit()
    return jsonify(animal.public()), 201 if created else 200


@api.get("/animals/<int:animal_id>")
@login_required
def animals_get(animal_id):
    return jsonify(animal_or_404(animal_id).public())


@api.patch("/animals/<int:animal_id>")
@login_required
def animals_update(animal_id):
    animal = animal_or_404(animal_id)
    owner_only(animal)
    set_animal(animal, json_body())
    db.session.commit()
    return jsonify(animal.public())


@api.delete("/animals/<int:animal_id>")
@login_required
def animals_delete(animal_id):
    animal = animal_or_404(animal_id)
    owner_only(animal)
    db.session.delete(animal)
    db.session.commit()
    return "", 204


@api.put("/animals/<int:animal_id>/veterinarian")
@login_required
def assign_vet(animal_id):
    animal = animal_or_404(animal_id)
    owner_only(animal)
    data = json_body()
    if "email" not in data:
        raise ApiError("Provide the veterinarian's email, or null to unassign.")
    if data["email"] is None:
        animal.vet_id = None
    else:
        vet = User.query.filter_by(email=email(data), role="veterinarian").first()
        if not vet:
            raise ApiError("Veterinarian account not found.", 404)
        animal.vet_id = vet.id
    db.session.commit()
    return jsonify(animal.public())


@api.get("/animals/<int:animal_id>/qr")
@login_required
def animal_qr(animal_id):
    animal = animal_or_404(animal_id)

    frontend_url = "https://livestock-tracker-frontend-five.vercel.app"
    qr_url = f"{frontend_url}/?animal={animal.id}"

    output = BytesIO()
    qrcode.make(qr_url).save(output, format="PNG")
    output.seek(0)

    return send_file(
        output,
        mimetype="image/png",
        download_name=f"{animal.animal_tag}.png",
        max_age=0
    )


@api.get("/animals/lookup")
@login_required
def animal_lookup():
    tag = request.args.get("tag")
    rfid = request.args.get("rfid")
    if bool(tag) == bool(rfid):
        raise ApiError("Provide exactly one query parameter: tag or rfid.")
    query = visible_animals()
    animal = query.filter_by(animal_tag=tag).first() if tag else query.filter_by(rfid=rfid).first()
    if not animal:
        raise ApiError("Animal not found.", 404)
    return jsonify(animal.public())


def set_health(record, data, creating=False):
    if creating or "visit_date" in data:
        record.visit_date = day(data, "visit_date", True)
        if record.visit_date > today():
            raise ApiError("visit_date cannot be in the future.")
    for key in ("symptoms", "diagnosis", "treatment", "medication", "notes"):
        if creating or key in data:
            setattr(record, key, string(data, key))
    if creating or "weight_kg" in data:
        record.weight_kg = weight(data)


def create_health(animal, data):
    client_id = string(data, "client_id", max_len=80)
    if client_id:
        prior = HealthRecord.query.filter_by(animal_id=animal.id, client_id=client_id).first()
        if prior:
            return prior, False
    record = HealthRecord(animal_id=animal.id, author_id=g.user.id, client_id=client_id)
    set_health(record, data, creating=True)
    db.session.add(record)
    db.session.flush()
    return record, True


@api.route("/animals/<int:animal_id>/health-records", methods=["GET", "POST"])
@login_required
def health_records(animal_id):
    animal = animal_or_404(animal_id)
    if request.method == "GET":
        records = HealthRecord.query.filter_by(animal_id=animal.id).order_by(HealthRecord.visit_date.desc()).all()
        return jsonify([r.public() for r in records])
    record, created = create_health(animal, json_body())
    db.session.commit()
    return jsonify(record.public()), 201 if created else 200


def record_edit_permission(animal, record):
    if g.user.id not in (animal.owner_id, record.author_id):
        raise ApiError("Only the owner or record author can edit or delete this record.", 403)


@api.route("/animals/<int:animal_id>/health-records/<int:record_id>", methods=["GET", "PATCH", "DELETE"])
@login_required
def health_detail(animal_id, record_id):
    animal = animal_or_404(animal_id)
    record = health_or_404(animal, record_id)
    if request.method == "GET":
        return jsonify(record.public())
    record_edit_permission(animal, record)
    if request.method == "DELETE":
        db.session.delete(record)
        db.session.commit()
        return "", 204
    set_health(record, json_body())
    db.session.commit()
    return jsonify(record.public())


def set_vaccine(record, data, creating=False):
    old_due = record.due_date
    if creating or "vaccine_name" in data:
        record.vaccine_name = string(data, "vaccine_name", True, 150)
    if creating or "due_date" in data:
        record.due_date = day(data, "due_date", True)
    for key in ("administered_date", "next_due_date"):
        if creating or key in data:
            setattr(record, key, day(data, key))
    if record.administered_date and record.administered_date > today():
        raise ApiError("administered_date cannot be in the future.")
    if record.administered_date and record.next_due_date and record.next_due_date <= record.administered_date:
        raise ApiError("next_due_date must be after administered_date.")
    if creating or "notes" in data:
        record.notes = string(data, "notes")
    if old_due != record.due_date:
        record.reminder_sent_at = None


def create_vaccine(animal, data):
    client_id = string(data, "client_id", max_len=80)
    if client_id:
        prior = Vaccination.query.filter_by(animal_id=animal.id, client_id=client_id).first()
        if prior:
            return prior, False
    record = Vaccination(animal_id=animal.id, author_id=g.user.id, client_id=client_id)
    set_vaccine(record, data, creating=True)
    db.session.add(record)
    db.session.flush()
    return record, True


@api.route("/animals/<int:animal_id>/vaccinations", methods=["GET", "POST"])
@login_required
def vaccination_records(animal_id):
    animal = animal_or_404(animal_id)
    if request.method == "GET":
        records = Vaccination.query.filter_by(animal_id=animal.id).order_by(Vaccination.due_date).all()
        return jsonify([r.public(today()) for r in records])
    record, created = create_vaccine(animal, json_body())
    db.session.commit()
    return jsonify(record.public(today())), 201 if created else 200


@api.route("/animals/<int:animal_id>/vaccinations/<int:record_id>", methods=["GET", "PATCH", "DELETE"])
@login_required
def vaccination_detail(animal_id, record_id):
    animal = animal_or_404(animal_id)
    record = vaccine_or_404(animal, record_id)
    if request.method == "GET":
        return jsonify(record.public(today()))
    # An assigned veterinarian may mark a farmer's scheduled vaccine as administered.
    if request.method == "DELETE":
        record_edit_permission(animal, record)
        db.session.delete(record)
        db.session.commit()
        return "", 204
    set_vaccine(record, json_body())
    db.session.commit()
    return jsonify(record.public(today()))


def all_vaccines():
    return Vaccination.query.filter(Vaccination.animal_id.in_(visible_animals().with_entities(Animal.id)))


@api.get("/reminders")
@login_required
def reminders():
    horizon = today() + timedelta(days=current_app.config["REMINDER_DAYS"])
    records = all_vaccines().filter(Vaccination.administered_date.is_(None),
                                     Vaccination.due_date <= horizon).order_by(Vaccination.due_date).all()
    return jsonify([dict(r.public(today()), animal_name=r.animal.name, animal_tag=r.animal.animal_tag)
                    for r in records])


@api.get("/dashboard")
@login_required
def dashboard():
    vaccines = all_vaccines()
    pending = vaccines.filter(Vaccination.administered_date.is_(None))
    return jsonify(
        total_animals=visible_animals().count(),
        total_health_records=HealthRecord.query.filter(
            HealthRecord.animal_id.in_(visible_animals().with_entities(Animal.id))).count(),
        completed_vaccinations=vaccines.filter(Vaccination.administered_date.is_not(None)).count(),
        overdue_vaccinations=pending.filter(Vaccination.due_date < today()).count(),
        upcoming_vaccinations=pending.filter(Vaccination.due_date >= today(),
            Vaccination.due_date <= today() + timedelta(days=current_app.config["REMINDER_DAYS"])).count(),
        scheduled_vaccinations=pending.count()
    )


@api.get("/sync")
@login_required
def snapshot():
    """Download current authorized records; client replaces its local snapshot."""
    animals = visible_animals().all()
    return jsonify(animals=[a.public() for a in animals],
                   health_records=[r.public() for a in animals for r in a.health_records],
                   vaccinations=[v.public(today()) for a in animals for v in a.vaccinations],
                   synced_at=now().isoformat(timespec="seconds") + "Z")


@api.post("/sync")
@login_required
def sync_upload():
    """Atomic batch of offline creates. Stable client_id values make retries safe."""
    data = json_body()
    entries = data.get("operations")
    if not isinstance(entries, list) or not 1 <= len(entries) <= 100:
        raise ApiError("operations must be a list with 1–100 objects.")
    results = []
    for op in entries:
        if not isinstance(op, dict) or not isinstance(op.get("data"), dict):
            raise ApiError("Every operation needs type and data.")
        payload = op["data"]
        string(payload, "client_id", True, 80)
        kind = op.get("type")
        if kind == "animal":
            record, created = create_animal(payload)
        elif kind in ("health_record", "vaccination"):
            # An offline animal can be referred to by the same client_id used to create it.
            if "animal_id" in op:
                aid = op["animal_id"]
                if type(aid) is not int:
                    raise ApiError("animal_id must be an integer.")
                animal = animal_or_404(aid)
            else:
                aid = string(op, "animal_client_id", True, 80)
                animal = Animal.query.filter_by(owner_id=g.user.id, client_id=aid).first()
                if not animal:
                    raise ApiError("Offline animal reference not found.", 404)
            if kind == "health_record":
                record, created = create_health(animal, payload)
            else:
                record, created = create_vaccine(animal, payload)
        else:
            raise ApiError("type must be animal, health_record or vaccination.")
        results.append({"type": kind, "created": created,
                        "record": record.public(today()) if kind == "vaccination" else record.public()})
    db.session.commit()
    return jsonify(results=results)
