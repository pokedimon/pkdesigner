import sqlite3
from flask import current_app, g
from werkzeug.exceptions import Conflict
from .schema import TYPES, field_value

SCHEMA = """
CREATE TABLE IF NOT EXISTS sites (
    id TEXT PRIMARY KEY, digest TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS site_tables (
    storage TEXT PRIMARY KEY,
    site TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    fields TEXT NOT NULL,
    readable INTEGER NOT NULL DEFAULT 0,
    writable INTEGER NOT NULL DEFAULT 0,
    UNIQUE (site, name)
);
"""


def db():
    if "db" not in g:
        conn = sqlite3.connect(current_app.config["DATABASE"])
        conn.row_factory = sqlite3.Row
        # SQLite lower() only folds ASCII by default.
        conn.create_function("casefold", 1, lambda v: v.casefold() if v is not None else None,
                             deterministic=True)
        conn.execute("PRAGMA foreign_keys=ON")
        g.db = conn
    return g.db


def close_db(_error):
    if conn := g.pop("db", None):
        conn.close()


def create_storage(storage, fields):
    # Storage names are generated internally. Column names pass identifier() first.
    columns = ["id INTEGER PRIMARY KEY AUTOINCREMENT"]
    for f in fields:
        definition = f'"{f["name"]}" {TYPES[f["type"]]}'
        if f["required"]:
            definition += " NOT NULL"
        if f["unique"]:
            definition += " UNIQUE"
        columns.append(definition)
    db().execute(f'CREATE TABLE "{storage}" ({", ".join(columns)}) STRICT')


def decode(row, fields):
    data = dict(row)
    for f in fields:
        if f["type"] == "boolean" and data[f["name"]] is not None:
            data[f["name"]] = bool(data[f["name"]])
    return data


def migrate(storage, previous, fields):
    """Apply compatible column changes atomically, preserving IDs and data."""
    old = {f["name"]: f["type"] for f in previous}
    new = {f["name"]: f["type"] for f in fields}
    conn = db()
    if conn.execute(f'SELECT 1 FROM "{storage}" LIMIT 1').fetchone():
        if any(new.get(name) != kind for name, kind in old.items()):
            raise Conflict("Removing or retyping a column requires an empty table")
        for f in fields:
            if f["name"] not in old:
                field_value(f, f.get("default"))
            elif f["required"]:
                column = f['name']
                missing = f'"{column}" IS NULL'
                if f["type"] == "text":
                    missing += f' OR trim("{column}") = \'\''
                if conn.execute(f'SELECT 1 FROM "{storage}" WHERE {missing} LIMIT 1').fetchone():
                    raise Conflict(f"Fill missing values in {column} first")
    temp = storage + "_next"
    create_storage(temp, fields)
    # Copy from existing columns or a bound default, never raw expressions.
    expressions = ['id'] + [f'"{f["name"]}"' if f["name"] in old else '?' for f in fields]
    defaults = [f.get("default") for f in fields if f["name"] not in old]
    conn.execute(f'INSERT INTO "{temp}" SELECT {", ".join(expressions)} FROM "{storage}"', defaults)
    conn.execute("UPDATE sqlite_sequence SET seq=max(seq, (SELECT seq FROM sqlite_sequence WHERE name=?)) "
                 "WHERE name=? AND EXISTS(SELECT 1 FROM sqlite_sequence WHERE name=?)", (storage,temp,storage))
    conn.execute(f'DROP TABLE "{storage}"')
    conn.execute(f'ALTER TABLE "{temp}" RENAME TO "{storage}"')
