import os
from pathlib import Path
from tempfile import TemporaryDirectory
from . import create_app


def run(config=None):
    create_app(config).run(host="127.0.0.1", port=int(os.environ.get("PK_PORT", 5050)), use_reloader=False)


if os.environ.get("PK_EPHEMERAL") == "1":
    with TemporaryDirectory() as folder:
        run({"DATABASE": Path(folder) / "tests.db"})
else:
    run()
