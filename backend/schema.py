"""Validation shared by the schema editor and generated site endpoints."""
from datetime import date
import math
import re
from werkzeug.exceptions import BadRequest


def identifier(value):
    if (not isinstance(value, str)
            or not re.fullmatch(r"[a-z][a-z0-9_]{0,47}", value)
            or value in {"id", "rowid", "oid", "constructor", "prototype"}):
        raise BadRequest("Use lowercase letters, digits and underscores. Start with a letter. 'id' is reserved.")
    return value


TYPES = {
    "integer": "INTEGER",
    "number": "REAL",
    "boolean": "INTEGER",
    "text": "TEXT",
    "email": "TEXT",
    "date": "TEXT",
}


def field_value(field, value):
    name, kind = field["name"], field["type"]
    if value is None:
        if field["required"]:
            raise BadRequest(f"{name} is required")
        return None
    if kind == "boolean":
        valid = isinstance(value, bool)
    elif kind == "integer":
        valid = type(value) is int and abs(value) <= 2**53 - 1
    elif kind == "number":
        valid = (type(value) in (int, float) and abs(value) <= 2**53 - 1
                 and math.isfinite(value))
    else:
        valid = isinstance(value, str) and len(value) <= 10000
        if valid and field["required"] and not value.strip():
            raise BadRequest(f"{name} is required")
        if valid and kind == "email":
            valid = len(value) <= 254 and re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value)
        if valid and kind == "date":
            try:
                valid = date.fromisoformat(value).isoformat() == value
            except ValueError:
                valid = False
    if not valid:
        raise BadRequest(f"{name}: invalid {kind} value")
    return value


def validate_fields(fields):
    if not isinstance(fields, list) or not 1 <= len(fields) <= 40:
        raise BadRequest("Provide 1 to 40 columns")
    names = set()
    for field in fields:
        if not isinstance(field, dict) or field.keys() - {"name", "type", "required", "unique", "default"}:
            raise BadRequest("Invalid column definition")
        name = identifier(field.get("name"))
        if name in names:
            raise BadRequest(f"Duplicate column: {name}")
        names.add(name)
        if not isinstance(field.get("type"), str) or field["type"] not in TYPES:
            raise BadRequest(f"{name}: unknown column type")
        for flag in ("required", "unique"):
            if not isinstance(field.setdefault(flag, False), bool):
                raise BadRequest(f"{name}: invalid {flag} flag")
        if "default" in field:
            field_value(field, field["default"])
    return fields


def validate_row(fields, data, partial=False):
    if data.keys() - {f["name"] for f in fields}:
        raise BadRequest("Unknown or read-only column")
    if partial and not data:
        raise BadRequest("No changes supplied")
    return {
        f["name"]: field_value(f, data.get(f["name"], f.get("default")))
        for f in fields if not partial or f["name"] in data
    }
