from tempfile import TemporaryDirectory
import unittest

from . import create_app

FIELDS = [
    {"name": "title", "type": "text", "required": True},
    {"name": "price", "type": "number", "required": True},
    {"name": "available", "type": "boolean", "default": True},
    {"name": "sku", "type": "integer", "unique": True},
]
ITEM = {"title": "Озеро", "price": 25.5, "sku": 5}


class SiteTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.config = {"TESTING": True, "DATABASE": folder.name + "/sites.db"}
        self.client = create_app(self.config).test_client()
        self.site, self.headers = self.create()
        self.schema = self.site + "/tables/tours"
        self.path = self.site + "/data/tours"

    def create(self):
        result = self.client.post("/api/sites", json={})
        self.assertEqual(result.status_code, 201)
        site = "/api/sites/" + result.json["id"]
        auth = {"Authorization": "Bearer " + result.json["key"]}
        response = self.client.post(site + "/tables", headers=auth,
                                    json={"name": "tours", "fields": FIELDS})
        self.assertEqual(response.status_code, 201)
        return site, auth

    def send(self, method, path, status, data=None, public=False):
        result = self.client.open(path, method=method, headers={} if public else self.headers,
                                  json=data if method == "GET" else data or {})
        self.assertEqual(result.status_code, status, result.get_data(as_text=True))
        return result.json if result.is_json else None

    def test_persistence_crud(self):
        record = self.send("POST", self.path, 201, ITEM)
        self.assertIs(record["available"], True)
        self.client = create_app(self.config).test_client()
        item = self.path + "/1"
        self.assertEqual(self.send("GET", item, 200), record)
        self.send("PATCH", item, 200, {"available": False})
        self.assertIs(self.send("GET", item, 200)["available"], False)
        self.send("PUT", item, 400, {"available": False})
        self.assertEqual(self.send("PUT", item, 200, ITEM), record)
        self.send("DELETE", item, 204)
        self.send("GET", item, 404)
        self.send("PATCH", item, 404, ITEM)

    def test_isolation(self):
        other, _ = self.create()
        self.send("GET", other, 401)
        self.send("DELETE", other + "/tables/tours", 401)
        self.send("POST", other + "/data/tours", 403, ITEM)
        self.send("DELETE", self.site, 401, public=True)
        self.send("DELETE", self.site, 204)
        self.send("GET", self.path, 404)

    def test_public_grants_and_pause(self):
        self.send("GET", self.path, 403, public=True)
        self.send("POST", self.path, 403, ITEM, True)
        self.send("PATCH", self.schema, 200, {"writable": True})
        self.assertEqual(self.send("POST", self.path, 201, ITEM, True), {"created": True})
        self.send("GET", self.path, 403, public=True)
        self.send("PATCH", self.schema, 200, {"readable": True, "writable": False})
        self.assertEqual(self.send("GET", self.path, 200, public=True)["total"], 1)
        self.send("PATCH", self.path + "/1", 403, ITEM, True)
        self.send("DELETE", self.path + "/1", 403, public=True)
        self.send("PATCH", self.site, 200, {"enabled": False})
        self.send("GET", self.path, 403, public=True)
        self.send("GET", self.path, 200)
        self.send("PATCH", self.site, 200, {"enabled": True})
        self.send("GET", self.path, 200, public=True)

    def test_public_list_filter_unicode_search_and_pages(self):
        for i, title in enumerate(["Озеро Синее", "ОЗЕРО", "Озеро Белое", "Река"]):
            self.send("POST", self.path, 201, dict(ITEM, title=title, sku=i, available=i != 1))
        url = self.path + "?filter=available&eq=true&q=озЕро&sort=sku&order=asc&limit=1"
        self.send("GET", url, 403, public=True)
        self.send("PATCH", self.schema, 200, {"readable": True})
        for offset, title in enumerate(["Озеро Синее", "Озеро Белое"]):
            result = self.send("GET", url + f"&offset={offset}", 200, public=True)
            self.assertEqual(result["total"], 2)
            self.assertEqual([x["title"] for x in result["items"]], [title])
        for column, value, total in [("sku", "2", 1), ("price", "25.50", 4), ("id", "2", 1),
                                     ("title", "ОЗЕРО", 1), ("available", "false", 1)]:
            data = self.send("GET", self.path + f"?filter={column}&eq={value}", 200, public=True)
            self.assertEqual(data["total"], total)

    def test_combined_filters(self):
        for sku, price in enumerate([20, 25.5, 28, 33, 40]):
            self.send("POST", self.path, 201, dict(ITEM, price=price, sku=sku))
        query = ("?filter=title&op=contains&eq=зЕр&filter=price&op=gte&eq=25.5"
                 "&filter=price&op=lte&eq=33&filter=sku&op=ne&eq=2&order=asc&limit=1")
        self.send("PATCH", self.schema, 200, {"readable": True})
        result = self.send("GET", self.path + query, 200, public=True)
        self.assertEqual(result["total"], 2)
        self.assertEqual(result["items"][0]["price"], 25.5)
        result = self.send("GET", self.path + query + "&offset=1", 200, public=True)
        self.assertEqual(result["items"][0]["price"], 33)
        result = self.send("GET", self.path + query + "&q=река", 200, public=True)
        self.assertEqual(result["total"], 0)

    def test_invalid_filter(self):
        for query in ["filter=title&op=gte&eq=a", "filter=id&op=contains&eq=1", "op=eq",
                      "filter=title&eq=hi&op=unknown", "filter=id&eq=1&op=eq&filter=sku&eq=1",
                      "filter=title&eq=a&eq=b", "&".join(["filter=id&eq=1"] * 7), "filter=title", "eq=1", "filter=unknown&eq=0", "filter=available&eq=not_bool",
                      "filter=sku&eq=3.5", "filter=price&eq=NaN", "filter=id&eq=999999999999999999999"]:
            self.send("GET", self.path + "?" + query, 400)

    def test_validation(self):
        for bad in [dict(price=True), dict(available=0), dict(sku=1.5),
                    dict(price=None), dict(id=45), dict(title="   ")]:
            self.send("POST", self.path, 400, {**ITEM, **bad})
        for schema in [{"fields": []}, {"fields": [*FIELDS, FIELDS[0]]},
                       {"name": "bad name"}, {"name": "id"}, {"writable": "false"}]:
            self.send("PATCH", self.schema, 400, schema)
        self.assertEqual(self.client.post("/api/sites").status_code, 415)
        self.send("POST", self.path, 201, ITEM)
        self.send("POST", self.path, 409, ITEM)

    def test_migration_and_rollback(self):
        self.send("POST", self.path, 201, ITEM)
        self.send("POST", self.path, 201, {**ITEM, "sku": 6})
        self.send("PATCH", self.schema, 409, {"fields": FIELDS[:-1]})
        extra = {"name": "tag", "type": "text", "default": "Alps"}
        self.send("PATCH", self.schema, 409, {"fields": [*FIELDS, dict(extra, unique=True)]})
        self.assertEqual(self.send("GET", self.path, 200)["total"], 2)
        self.send("PATCH", self.schema, 200, {"fields": [*FIELDS, extra], "name": "trips"})
        self.send("GET", self.path, 404)
        self.assertEqual(self.send("GET", self.site + "/data/trips/1", 200)["tag"], "Alps")
        self.send("DELETE", self.site + "/tables/trips", 204)
        self.assertFalse(self.send("GET", self.site, 200)["tables"])

    def test_search_sort_pagination(self):
        for i in range(4):
            self.send("POST", self.path, 201, dict(ITEM, sku=i, title="Tour " + str(i)))
        result = self.send("GET", self.path + "?q=tour&sort=sku&order=asc&limit=1&offset=2", 200)
        self.assertEqual(result["items"][0]["sku"], 2)
        self.assertEqual(result["total"], 4)
        self.send("GET", self.path + "?sort=missing", 400)
        self.send("GET", self.path + "?limit=0", 400)

    def test_isolated_export_server(self):
        from pathlib import Path
        with TemporaryDirectory() as folder:
            root = Path(folder)
            with self.assertRaises(ValueError):
                create_app(self.config, site_folder=root)
            for name in ("index.html", "site.css", "near/by/index.html", "assets/chunk-ab.js", "private.db"):
                dest = root / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(name)
            (root / "404.html").write_text("<head></head><body>Missing page</body>")
            published = create_app(self.config, site_folder=root).test_client()
            for url, name in [("/", "index.html"), ("/near/by/", "near/by/index.html"),
                              ("/assets/chunk-ab.js", "assets/chunk-ab.js")]:
                with published.get(url) as response:
                    self.assertEqual(response.data.decode(), name)
            self.assertEqual(published.get("/near/by").status_code, 308)
            missing = published.get("/near/missing")
            self.assertEqual(missing.status_code, 404)
            self.assertIn(b'<base href="/">', missing.data)
            self.assertEqual(published.get("/private.db").status_code, 404)
            self.assertEqual(published.post("/api/sites", json={}).status_code, 404)
            self.assertEqual(published.get(self.site, headers=self.headers).status_code, 404)
            self.assertEqual(published.get(self.path, headers=self.headers).status_code, 403)
            self.send("PATCH", self.schema, 200, {"readable": True, "writable": True})
            self.assertEqual(published.post(self.path, json=ITEM).status_code, 201)
            self.assertEqual(published.get(self.path).json["items"][0]["title"], ITEM["title"])
            self.assertEqual(published.delete(self.path + "/1", headers=self.headers, json={}).status_code, 403)
            self.assertEqual(self.send("GET", self.path, 200)["total"], 1)

    def test_local_hosts_only(self):
        response = self.client.get("/api/health", headers={"Host": "invalid.example"})
        self.assertEqual(response.status_code, 400)
