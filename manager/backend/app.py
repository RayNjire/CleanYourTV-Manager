"""Same-origin, loopback API. This service has no TV-operation endpoints."""

import hmac
import os
from pathlib import Path
import secrets
import threading
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict

from .readiness import inspect_computer

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
token = secrets.token_urlsafe(32)
check_lock = threading.Lock()
origins = {"https://cleanyourtv-manager.test", "http://cleanyourtv-manager.test",
           "http://127.0.0.1:5187", "http://localhost:5187", "http://127.0.0.1:5188", "http://localhost:5188"}
hosts = {"cleanyourtv-manager.test", "cleanyourtv-manager.test:443", "cleanyourtv-manager.test:80",
         "127.0.0.1:5187", "localhost:5187", "127.0.0.1:5188", "localhost:5188"}


@app.on_event("startup")
def announce_desktop_startup():
    # The desktop shell waits for this child-process signal before loading the UI.
    if os.environ.get("CYTV_DESKTOP") == "1":
        print("CYTV_READY", flush=True)


@app.middleware("http")
async def local_only(request: Request, call_next):
    origin = request.headers.get("origin")
    if request.headers.get("host", "").lower() not in hosts or (origin and origin not in origins) or request.headers.get("sec-fetch-site") == "cross-site":
        return JSONResponse({"detail": "Open the manager at its configured local address."}, status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/api/health")
def health():
    return {"service": "Clean Your TV Manager", "readiness": True,
            "development": os.environ.get("CYTV_ENV") == "development", "tvOperations": False}


@app.get("/api/session")
def session(request: Request):
    if request.headers.get("x-cytv-client") != "1":
        raise HTTPException(403, "Open the manager in your browser.")
    return {"token": token}


class CheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    route: Literal["new", "existing"]


@app.post("/api/readiness")
def readiness(body: CheckRequest, request: Request):
    supplied = request.headers.get("x-cytv-token", "")
    if request.headers.get("origin") not in origins or not hmac.compare_digest(supplied.encode(), token.encode()):
        raise HTTPException(403, "The local session changed. Check again to reconnect.")
    if not check_lock.acquire(blocking=False):
        raise HTTPException(409, "A computer check is already running. Wait a moment, then retry.")
    try:
        return inspect_computer(body.route)
    except OSError:
        raise HTTPException(503, "An installed tool folder could not be read. Check its permissions and retry.")
    finally:
        check_lock.release()


# Production serves the built UI from the same process. Vite proxies /api in development.
dist = Path(os.environ["CYTV_FRONTEND_DIR"]) if os.environ.get("CYTV_FRONTEND_DIR") else Path(__file__).resolve().parents[1] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
