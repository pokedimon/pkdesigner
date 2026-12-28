"""PKDesigner local site service. Only explicit table grants allow anonymous access."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import sqlite3

from flask import Flask, abort, request
from werkzeug.exceptions import BadRequest, HTTPException, NotFound
from .database import SCHEMA, close_db, create_storage, db, decode, migrate
from .published import mount_export
from .schema import field_value, identifier, validate_fields, validate_row


def payload(allowed=None):
    data = request.get_json()
    if not isinstance(data, dict) or (allowed is not None and data.keys() - allowed):
        raise BadRequest("Expected a JSON object with supported fields")
    return data


def boolean(data, key, fallback):
    value = data.get(key, fallback)
    if not isinstance(value, bool):
        raise BadRequest(f"{key} must be a boolean")
    return value


def site_info(site):
    row = db().execute("SELECT * FROM sites WHERE id=?", (site,)).fetchone()
    if not row:
        raise NotFound("Site not found")
    return row


def is_owner(row):
    auth = request.authorization
    if not auth or auth.type != "bearer" or not auth.token:
        return False
    return secrets.compare_digest(row["digest"], hashlib.sha256(auth.token.encode()).hexdigest())


def owner(site):
    row = site_info(site)
    if not is_owner(row):
        abort(401, "A valid site management key is required")
    return row


def table_info(site, table):
    row = db().execute("SELECT * FROM site_tables WHERE site=? AND name=?", (site, table)).fetchone()
    if not row:
        raise NotFound("Table not found")
    return row


def describe(row):
    storage = row["storage"]
    return dict(name=row["name"], fields=json.loads(row["fields"]),
                readable=bool(row["readable"]), writable=bool(row["writable"]),
                count=db().execute(f'SELECT count(*) FROM "{storage}"').fetchone()[0])


def page_args():
    try:
        limit = int(request.args.get("limit", 25))
        offset = int(request.args.get("offset", 0))
    except ValueError as exc:
        raise BadRequest("Invalid pagination") from exc
    if not 1 <= limit <= 100 or not 0 <= offset <= 2**53 - 1:
        raise BadRequest("Limit must be 1–100 and offset must be non-negative")
    return limit, offset


def list_rows(storage, fields):
    limit, offset = page_args()
    sort = request.args.get("sort", "id")
    order = request.args.get("order", "desc")
    columns = {f["name"]: f for f in fields}
    columns["id"] = {"name": "id", "type": "integer", "required": True}
    if sort not in columns or order not in ("asc", "desc"):
        raise BadRequest("Invalid sort column or order")
    clauses, params = [], []
    names = request.args.getlist("filter")
    values = request.args.getlist("eq")
    operators = request.args.getlist("op") or ["eq"] * len(names)
    if not (len(names) == len(values) == len(operators) <= 6):
        raise BadRequest("Invalid filter conditions")
    comparisons = {"eq": "=", "ne": "<>", "gte": ">=", "lte": "<="}
    for name, raw, op in zip(names, values, operators):
        if name not in columns:
            raise BadRequest("Invalid filter conditions")
        field = columns[name]
        if op == "contains" and field["type"] in ("text", "email"):
            if not raw.strip() or len(raw) > 10000:
                raise BadRequest("Invalid filter value")
            clauses.append(f'instr(casefold("{name}"), ?)')
            params.append(raw.casefold())
            continue
        if op not in comparisons or (op in ("gte", "lte") and
                                     field["type"] not in ("integer", "number", "date")):
            raise BadRequest("Invalid filter operator")
        try:
            if field["type"] == "boolean":
                value = {"true": True, "false": False}[raw]
            elif field["type"] == "integer":
                value = int(raw)
            elif field["type"] == "number":
                value = float(raw)
            else:
                value = raw
        except (KeyError, ValueError):
            raise BadRequest("Invalid filter value") from None
        clauses.append(f'"{name}" {comparisons[op]} ?')
        params.append(field_value(field, value))
    term = request.args.get("q", "").strip()
    if term:
        search = " OR ".join(f'instr(casefold(CAST("{k}" AS TEXT)), ?)' for k in columns)
        clauses.append(f"({search})")
        params.extend([term.casefold()] * len(columns))
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    source = f'FROM "{storage}"{where}'
    total = db().execute(f'SELECT count(*) {source}', params).fetchone()[0]
    rows = db().execute(f'SELECT * {source} ORDER BY "{sort}" {order}, id LIMIT ? OFFSET ?',
                        [*params, limit, offset])
    return dict(items=[decode(row, fields) for row in rows], total=total)


def create_app(config=None, *, site_folder=None):
    root = Path(__file__).resolve().parent.parent
    package = root / "package.json"
    version = (json.loads(package.read_text(encoding="utf-8"))["version"] if package.is_file()
               else (root / "VERSION").read_text(encoding="utf-8").strip())
    public = site_folder is not None
    app = Flask(__name__, static_folder=None if public else str(root / "dist"), static_url_path="")
    if public:
        mount_export(app, site_folder)
    else:
        @app.get("/")
        def index():
            return app.send_static_file("index.html")

    app.config.update(DATABASE=os.environ.get("PK_DATABASE", root / "instance" / "sites.db"),
                      MAX_CONTENT_LENGTH=512 * 1024, TRUSTED_HOSTS=["127.0.0.1", "localhost", "[::1]"])
    if config:
        app.config.update(config)
    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    app.teardown_appcontext(close_db)
    with app.app_context():
        db().executescript(SCHEMA)

    @app.before_request
    def transaction():
        if public and request.endpoint not in ("published", "records", "health"):
            abort(404)
        if request.path.startswith("/api/"):
            if request.method not in ("GET", "HEAD", "OPTIONS"):
                if not request.is_json:
                    abort(415, "Use application/json")
                db().execute("BEGIN IMMEDIATE")
            else:
                db().execute("BEGIN")

    @app.after_request
    def finish(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        if not public and request.path in ("/", "/index.html"):
            response.headers["Cache-Control"] = "no-store"
        if request.path.startswith("/api/"):
            if response.status_code < 400:
                db().commit()
            else:
                db().rollback()
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(HTTPException)
    def problem(error):
        return {"error": error.description}, error.code

    @app.errorhandler(sqlite3.IntegrityError)
    def conflict(_error):
        return {"error": "Duplicate table name or unique column value"}, 409

    @app.get("/api/health")
    def health():
        return {"ok": True, "service": "pkdesigner", "version": version}

    @app.post("/api/sites")
    def create_site():
        payload(set())
        site, key = secrets.token_hex(16), secrets.token_urlsafe(32)
        db().execute("INSERT INTO sites(id,digest) VALUES(?,?)",
                     (site, hashlib.sha256(key.encode()).hexdigest()))
        return {"id": site, "key": key}, 201

    @app.route("/api/sites/<site>", methods=["GET", "PATCH", "DELETE"])
    def manage(site):
        current = owner(site)
        tables = db().execute("SELECT * FROM site_tables WHERE site=? ORDER BY name", (site,)).fetchall()
        if request.method == "DELETE":
            for t in tables:
                db().execute(f'DROP TABLE "{t["storage"]}"')
            db().execute("DELETE FROM sites WHERE id=?", (site,))
            return "", 204
        enabled = bool(current["enabled"])
        if request.method == "PATCH":
            enabled = boolean(payload({"enabled"}), "enabled", enabled)
            db().execute("UPDATE sites SET enabled=? WHERE id=?", (enabled, site))
        return {"id": site, "enabled": enabled, "tables": [describe(t) for t in tables]}

    @app.post("/api/sites/<site>/tables")
    def add_table(site):
        owner(site)
        data = payload({"name", "fields"})
        name = identifier(data.get("name"))
        fields = validate_fields(data.get("fields"))
        storage = "data_" + secrets.token_hex(16)
        db().execute("INSERT INTO site_tables(site,name,fields,storage) VALUES(?,?,?,?)",
                     (site, name, json.dumps(fields), storage))
        create_storage(storage, fields)
        return describe(table_info(site, name)), 201

    @app.route("/api/sites/<site>/tables/<table>", methods=["PATCH", "DELETE"])
    def edit_table(site, table):
        owner(site)
        row = table_info(site, table)
        storage = row["storage"]
        if request.method == "DELETE":
            db().execute(f'DROP TABLE "{storage}"')
            db().execute("DELETE FROM site_tables WHERE storage=?", (storage,))
            return "", 204
        data = payload({"name", "fields", "readable", "writable"})
        name = identifier(data.get("name", table))
        old = json.loads(row["fields"])
        fields = validate_fields(data.get("fields", old))
        if old != fields:
            migrate(storage, old, fields)
        db().execute("UPDATE site_tables SET name=?, fields=?, readable=?, writable=? WHERE storage=?",
                     (name, json.dumps(fields), boolean(data, "readable", bool(row["readable"])),
                      boolean(data, "writable", bool(row["writable"])), storage))
        return describe(table_info(site, name))

    @app.route("/api/sites/<site>/data/<table>", methods=["GET", "POST"])
    @app.route("/api/sites/<site>/data/<table>/<int:item>", methods=["GET", "PUT", "PATCH", "DELETE"])
    def records(site, table, item=None):
        entry = site_info(site)
        admin = not public and is_owner(entry)
        if not admin and not entry["enabled"]:
            abort(403, "Site API is paused")
        row = table_info(site, table)
        method = request.method
        read = method in ("GET", "HEAD")
        if not admin and not ((read and row["readable"]) or (method == "POST" and row["writable"])):
            abort(403, "Table access denied")
        storage, fields = row["storage"], json.loads(row["fields"])
        if item is not None and item > 2**63 - 1:
            raise NotFound("Record not found")
        if read and item is None:
            return list_rows(storage, fields)
        if method == "DELETE":
            cursor = db().execute(f'DELETE FROM "{storage}" WHERE id=?', (item,))
            if not cursor.rowcount:
                raise NotFound("Record not found")
            return "", 204
        if not read:
            values = validate_row(fields, payload(), method == "PATCH")
            if method == "POST":
                params = ",".join("?" for _ in values)
                item = db().execute(f'INSERT INTO "{storage}" VALUES(NULL,{params})',
                                    list(values.values())).lastrowid
                if not admin and not row["readable"]:
                    return {"created": True}, 201
            else:
                assignments = ", ".join(f'"{key}"=?' for key in values)
                db().execute(f'UPDATE "{storage}" SET {assignments} WHERE id=?', [*values.values(), item])
        saved = db().execute(f'SELECT * FROM "{storage}" WHERE id=?', (item,)).fetchone()
        if not saved:
            raise NotFound("Record not found")
        return decode(saved, fields), 201 if method == "POST" else 200

    return app
