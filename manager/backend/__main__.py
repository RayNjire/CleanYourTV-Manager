import argparse
import os

import uvicorn

parser = argparse.ArgumentParser(description="Run the local Clean Your TV Manager service.")
parser.add_argument("--dev", action="store_true", help="Use the development API port; Vite serves the UI.")
args = parser.parse_args()
os.environ["CYTV_ENV"] = "development" if args.dev else "production"
uvicorn.run("backend.app:app", host="127.0.0.1", port=5188 if args.dev else 5187,
            workers=1, proxy_headers=False)
