import argparse
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from . import create_app


def main():
    parser = argparse.ArgumentParser(description="Run PKDesigner or preview a site export locally")
    parser.add_argument("--site", type=Path, help="directory with unpacked HTML export or built React dist")
    parser.add_argument("--no-build", action="store_true", help="skip the editor build when using Vite")
    args = parser.parse_args()
    editor_port = int(os.environ.get("PK_PORT", 5050))
    port = int(os.environ.get("PK_SITE_PORT", 5051)) if args.site else editor_port
    if args.site and port == editor_port:
        parser.error("Use a separate PK_SITE_PORT for exported sites")

    # Release archives already contain dist and don't require Node.js.
    root = Path(__file__).resolve().parent.parent
    if not args.site and not args.no_build and (root / "package.json").is_file():
        npm = shutil.which("npm")
        if not npm:
            parser.error("Install Node.js 24 and npm to build PKDesigner from source")
        try:
            subprocess.run([npm, "run", "build"], cwd=root, check=True)
        except subprocess.CalledProcessError:
            parser.error("Editor build failed. Check the output above and run npm install --no-package-lock if needed")

    def run(config=None):
        try:
            app = create_app(config, site_folder=args.site)
        except ValueError as error:
            parser.error(str(error))
        app.run(host="127.0.0.1", port=port, use_reloader=False)

    if os.environ.get("PK_EPHEMERAL") == "1":
        with TemporaryDirectory() as folder:
            run({"DATABASE": Path(folder) / "tests.db"})
    else:
        run()


if __name__ == "__main__":
    main()
