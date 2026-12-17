"""Request validation shared by the API."""
from datetime import date
import math
import re
from flask import request


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def json_body():
    value = request.get_json(silent=True)
    if not isinstance(value, dict):
        raise ApiError("Expected a JSON object.")
    return value


def string(data, key, required=False, max_len=5000):
    value = data.get(key)
    if value is None or value == "":
        if required:
            raise ApiError(f"{key} is required.")
        return None
    if not isinstance(value, str):
        raise ApiError(f"{key} must be text.")
    value = value.strip()
    if not value:
        if required:
            raise ApiError(f"{key} is required.")
        return None
    if len(value) > max_len:
        raise ApiError(f"{key} must contain at most {max_len} characters.")
    return value


def day(data, key, required=False):
    value = string(data, key, required, 10)
    if value is None:
        return None
    try:
        parsed = date.fromisoformat(value)
        if parsed.isoformat() != value:
            raise ValueError
        return parsed
    except ValueError:
        raise ApiError(f"{key} must use YYYY-MM-DD.")


def email(data):
    value = string(data, "email", True, 254).lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
        raise ApiError("Enter a valid email address.")
    return value


def phone(data):
    value = string(data, "phone", max_len=20)
    if value and not re.fullmatch(r"\+[1-9]\d{7,14}", value):
        raise ApiError("phone must be in international format, e.g. +919876543210.")
    return value


def boolean(data, key):
    value = data.get(key, False)
    if not isinstance(value, bool):
        raise ApiError(f"{key} must be true or false.")
    return value


def weight(data):
    value = data.get("weight_kg")
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        raise ApiError("weight_kg must be a number.")
    try:
        value = float(value)
        if not math.isfinite(value) or value <= 0:
            raise ValueError
    except (ValueError, TypeError, OverflowError):
        raise ApiError("weight_kg must be a positive finite number.")
    return value
