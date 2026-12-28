import argparse
import asyncio
import os
import socket

import uvicorn

parser = argparse.ArgumentParser(description="Run the local Clean Your TV Manager service.")
parser.add_argument("--dev", action="store_true", help="Use the development API port; Vite serves the UI.")
parser.add_argument("--desktop", action="store_true", help="Start the desktop app's local service.")
args = parser.parse_args()
if args.dev and args.desktop:
    parser.error("--dev and --desktop cannot be combined")
os.environ["CYTV_ENV"] = "development" if args.dev else "production"
if args.desktop:
    os.environ["CYTV_DESKTOP"] = "1"
    from backend.app import app

    # Bind first: an occupied port must not be mistaken for this child process.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        if os.name == "nt":
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        listener.bind(("127.0.0.1", 5187))
        listener.listen(128)
        config = uvicorn.Config(app, host="127.0.0.1", port=5187, workers=1, proxy_headers=False)
        asyncio.run(uvicorn.Server(config).serve(sockets=[listener]))
else:
    uvicorn.run("backend.app:app", host="127.0.0.1", port=5188 if args.dev else 5187,
                workers=1, proxy_headers=False)
