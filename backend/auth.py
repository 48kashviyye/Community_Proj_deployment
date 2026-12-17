"""Password hashing and expiring bearer-token authentication."""
from functools import wraps
from flask import current_app, g, request
from itsdangerous import URLSafeTimedSerializer, BadData
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User
from validation import ApiError


def serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="livestock-api-v1")


def issue_token(user):
    return serializer().dumps({"user_id": user.id})


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            raise ApiError("Bearer token required.", 401)
        try:
            payload = serializer().loads(header[7:], max_age=current_app.config["TOKEN_MAX_AGE"])
            g.user = db.session.get(User, payload["user_id"])
        except (BadData, KeyError, TypeError):
            raise ApiError("Invalid or expired token. Please log in again.", 401)
        if g.user is None:
            raise ApiError("Account not found.", 401)
        return view(*args, **kwargs)
    return wrapper


def hash_password(password):
    return generate_password_hash(password)


def verify_password(user, password):
    return check_password_hash(user.password_hash, password)
