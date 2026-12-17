-- Run in MySQL Workbench as a database administrator.
-- Change the sample password below BEFORE running.
CREATE DATABASE IF NOT EXISTS livestock_tracker
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'livestock_user'@'localhost'
  IDENTIFIED BY 'REPLACE_WITH_YOUR_OWN_STRONG_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, ALTER, REFERENCES
  ON livestock_tracker.* TO 'livestock_user'@'localhost';

-- The Flask app creates all required tables on first startup.
-- Configure DATABASE_URL in .env. Do not use your MySQL root account in the app.
