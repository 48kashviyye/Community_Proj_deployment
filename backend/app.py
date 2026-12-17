"""Flask REST API for Livestock Health Record and Vaccination Tracker."""
import os
import secrets
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException

from models import db
from routes import api
from validation import ApiError

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def local_secret(instance_path):
    path = Path(instance_path) / "secret.key"
    if not path.exists():
        try:
            with path.open("x", encoding="utf-8") as f:
                f.write(secrets.token_hex(32))
            try:
                path.chmod(0o600)
            except OSError:
                pass
        except FileExistsError:
            pass
    return path.read_text(encoding="utf-8").strip()


def create_app(test_config=None):
    app = Flask(__name__, instance_path=str(BASE_DIR / "instance"))
    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.getenv("DATABASE_URL") or "sqlite:///livestock.db",
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True},
        TOKEN_MAX_AGE=int(os.getenv("TOKEN_MAX_AGE", "86400")),
        REMINDER_DAYS=int(os.getenv("REMINDER_DAYS", "7")),
        APP_TIMEZONE=os.getenv("APP_TIMEZONE", "Asia/Kolkata"),
        MAX_CONTENT_LENGTH=1024 * 1024,
        SECRET_KEY=os.getenv("SECRET_KEY"),
    )
    if test_config:
        app.config.update(test_config)
    if not app.config["SECRET_KEY"]:
        app.config["SECRET_KEY"] = local_secret(app.instance_path)
    ZoneInfo(app.config["APP_TIMEZONE"])  # Fail early for invalid timezone.
    origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,http://localhost:5500,http://127.0.0.1:5500")
    CORS(app, resources={r"/api/*": {"origins": [v.strip() for v in origins.split(",") if v.strip()]}},
         allow_headers=["Content-Type", "Authorization"])
    db.init_app(app)
    app.register_blueprint(api, url_prefix="/api")

    @app.get("/")
    def index():
        return jsonify(name="Livestock Health Record and Vaccination Tracker",
                       status="running", health="/api/health", docs="See README.md and API.md")

    @app.get("/api/health")
    def health():
        db.session.execute(db.text("SELECT 1"))
        return jsonify(status="ok", database="connected",
                       timestamp=datetime.now(ZoneInfo(app.config["APP_TIMEZONE"])).isoformat())

    @app.errorhandler(ApiError)
    def bad_request(exc):
        db.session.rollback()
        return jsonify(error=exc.message), exc.status

    @app.errorhandler(IntegrityError)
    def conflict(exc):
        db.session.rollback()
        return jsonify(error="Duplicate or conflicting database record."), 409

    @app.errorhandler(HTTPException)
    def http_error(exc):
        return jsonify(error=exc.description), exc.code

    @app.errorhandler(Exception)
    def internal_error(exc):
        db.session.rollback()
        app.logger.exception("Unhandled API error")
        return jsonify(error="Internal server error. See backend logs."), 500

    with app.app_context():
        db.create_all()
    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=False)
