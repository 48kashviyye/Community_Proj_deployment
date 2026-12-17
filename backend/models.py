"""Persistent livestock data models."""
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.isoformat(timespec="seconds") + "Z"
    return value.isoformat()


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(254), unique=True, nullable=False)
    phone = db.Column(db.String(20), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False)
    sms_opt_in = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=now)

    def public(self):
        return dict(id=self.id, name=self.name, email=self.email,
                    phone=self.phone, role=self.role, sms_opt_in=self.sms_opt_in)


class Animal(db.Model):
    __tablename__ = "animals"
    id = db.Column(db.Integer, primary_key=True)
    animal_tag = db.Column(db.String(40), unique=True, nullable=False, index=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    vet_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    name = db.Column(db.String(120), nullable=False)
    species = db.Column(db.String(80), nullable=False)
    breed = db.Column(db.String(100))
    sex = db.Column(db.String(20))
    date_of_birth = db.Column(db.Date)
    rfid = db.Column(db.String(120), unique=True)
    notes = db.Column(db.Text)
    client_id = db.Column(db.String(80))
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    updated_at = db.Column(db.DateTime, nullable=False, default=now, onupdate=now)
    __table_args__ = (db.UniqueConstraint("owner_id", "client_id", name="uq_animal_client"),)
    health_records = db.relationship("HealthRecord", cascade="all, delete-orphan", backref="animal")
    vaccinations = db.relationship("Vaccination", cascade="all, delete-orphan", backref="animal")

    def public(self):
        return dict(id=self.id, animal_tag=self.animal_tag, owner_id=self.owner_id,
                    vet_id=self.vet_id, name=self.name, species=self.species,
                    breed=self.breed, sex=self.sex, date_of_birth=iso(self.date_of_birth),
                    rfid=self.rfid, notes=self.notes, client_id=self.client_id,
                    created_at=iso(self.created_at), updated_at=iso(self.updated_at),
                    qr_url=f"/api/animals/{self.id}/qr")


class HealthRecord(db.Model):
    __tablename__ = "health_records"
    id = db.Column(db.Integer, primary_key=True)
    animal_id = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=False, index=True)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    visit_date = db.Column(db.Date, nullable=False)
    symptoms = db.Column(db.Text)
    diagnosis = db.Column(db.Text)
    treatment = db.Column(db.Text)
    medication = db.Column(db.Text)
    notes = db.Column(db.Text)
    weight_kg = db.Column(db.Float)
    client_id = db.Column(db.String(80))
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    updated_at = db.Column(db.DateTime, nullable=False, default=now, onupdate=now)
    __table_args__ = (db.UniqueConstraint("animal_id", "client_id", name="uq_health_client"),)

    def public(self):
        return dict(id=self.id, animal_id=self.animal_id, author_id=self.author_id,
                    visit_date=iso(self.visit_date), symptoms=self.symptoms,
                    diagnosis=self.diagnosis, treatment=self.treatment, medication=self.medication,
                    notes=self.notes, weight_kg=self.weight_kg, client_id=self.client_id,
                    created_at=iso(self.created_at), updated_at=iso(self.updated_at))


class Vaccination(db.Model):
    __tablename__ = "vaccinations"
    id = db.Column(db.Integer, primary_key=True)
    animal_id = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=False, index=True)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    vaccine_name = db.Column(db.String(150), nullable=False)
    due_date = db.Column(db.Date, nullable=False, index=True)
    administered_date = db.Column(db.Date)
    next_due_date = db.Column(db.Date)
    notes = db.Column(db.Text)
    client_id = db.Column(db.String(80))
    reminder_sent_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    updated_at = db.Column(db.DateTime, nullable=False, default=now, onupdate=now)
    __table_args__ = (db.UniqueConstraint("animal_id", "client_id", name="uq_vaccine_client"),)

    def public(self, today):
        if self.administered_date:
            status = "completed"
        elif self.due_date < today:
            status = "overdue"
        elif self.due_date == today:
            status = "due_today"
        else:
            status = "scheduled"
        return dict(id=self.id, animal_id=self.animal_id, author_id=self.author_id,
                    vaccine_name=self.vaccine_name, due_date=iso(self.due_date),
                    administered_date=iso(self.administered_date), next_due_date=iso(self.next_due_date),
                    notes=self.notes, client_id=self.client_id, status=status,
                    reminder_sent_at=iso(self.reminder_sent_at),
                    created_at=iso(self.created_at), updated_at=iso(self.updated_at))
