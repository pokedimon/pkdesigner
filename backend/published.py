"""Local preview of a static export on its own origin."""
from pathlib import Path
import re

from flask import abort, redirect, request, send_file

PAGE = re.compile(r"(?:[a-z0-9_-]+/)*index\.html|404\.html")
ASSET = re.compile(r"(?:assets|media)/[\w.-]+\.(?:css|js|woff2?|ttf|otf|png|jpe?g|gif|webp)")


def mount_export(app, folder):
    root = Path(folder).resolve()

    def file(name):
        candidate = (root / name).resolve()
        return candidate if candidate.is_relative_to(root) and candidate.is_file() else None

    if not file("index.html") or not file("site.css"):
        raise ValueError("Expected an unpacked HTML export or the built React dist directory")

    @app.get("/", defaults={"name": ""})
    @app.get("/<path:name>")
    def published(name):
        if not name or name.endswith("/"):
            name += "index.html"
        elif re.fullmatch(r"[a-z0-9_-]+(?:/[a-z0-9_-]+)*", name) and file(name + "/index.html"):
            return redirect("/" + name + "/", code=308)
        if PAGE.fullmatch(name) or ASSET.fullmatch(name) or name in {"site.css", "site.js"}:
            path = file(name)
            if path:
                return send_file(path)
        # Resolve links from the site root even when the missing URL is nested.
        error = file("404.html")
        if error and ("text/html" in request.accept_mimetypes or not request.accept_mimetypes):
            return error.read_text(encoding="utf-8").replace("<head>", '<head><base href="/">', 1), 404
        abort(404)
