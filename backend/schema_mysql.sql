-- Generated from models.py; app.py creates these automatically.
USE livestock_tracker;

CREATE TABLE users (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	name VARCHAR(120) NOT NULL, 
	email VARCHAR(254) NOT NULL, 
	phone VARCHAR(20), 
	password_hash VARCHAR(255) NOT NULL, 
	`role` VARCHAR(20) NOT NULL, 
	sms_opt_in BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (email)
);

CREATE TABLE animals (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	animal_tag VARCHAR(40) NOT NULL, 
	owner_id INTEGER NOT NULL, 
	vet_id INTEGER, 
	name VARCHAR(120) NOT NULL, 
	species VARCHAR(80) NOT NULL, 
	breed VARCHAR(100), 
	sex VARCHAR(20), 
	date_of_birth DATE, 
	rfid VARCHAR(120), 
	notes TEXT, 
	client_id VARCHAR(80), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_animal_client UNIQUE (owner_id, client_id), 
	FOREIGN KEY(owner_id) REFERENCES users (id), 
	FOREIGN KEY(vet_id) REFERENCES users (id), 
	UNIQUE (rfid)
);

CREATE UNIQUE INDEX ix_animals_animal_tag ON animals (animal_tag);

CREATE INDEX ix_animals_vet_id ON animals (vet_id);

CREATE INDEX ix_animals_owner_id ON animals (owner_id);

CREATE TABLE health_records (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	animal_id INTEGER NOT NULL, 
	author_id INTEGER NOT NULL, 
	visit_date DATE NOT NULL, 
	symptoms TEXT, 
	diagnosis TEXT, 
	treatment TEXT, 
	medication TEXT, 
	notes TEXT, 
	weight_kg FLOAT, 
	client_id VARCHAR(80), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_health_client UNIQUE (animal_id, client_id), 
	FOREIGN KEY(animal_id) REFERENCES animals (id), 
	FOREIGN KEY(author_id) REFERENCES users (id)
);

CREATE INDEX ix_health_records_animal_id ON health_records (animal_id);

CREATE TABLE vaccinations (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	animal_id INTEGER NOT NULL, 
	author_id INTEGER NOT NULL, 
	vaccine_name VARCHAR(150) NOT NULL, 
	due_date DATE NOT NULL, 
	administered_date DATE, 
	next_due_date DATE, 
	notes TEXT, 
	client_id VARCHAR(80), 
	reminder_sent_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_vaccine_client UNIQUE (animal_id, client_id), 
	FOREIGN KEY(animal_id) REFERENCES animals (id), 
	FOREIGN KEY(author_id) REFERENCES users (id)
);

CREATE INDEX ix_vaccinations_animal_id ON vaccinations (animal_id);

CREATE INDEX ix_vaccinations_due_date ON vaccinations (due_date);
