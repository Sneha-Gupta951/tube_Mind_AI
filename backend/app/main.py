import os

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.analyses import router as analyses_router
from .api.captions import router as captions_router
from .api.health import router as health_router
from .config import CORS_ORIGINS

async def require_account(request: Request):
    if not os.getenv("RENDER") and os.getenv("REQUIRE_AUTH") != "true":
        return
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Sign in to continue.")
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url.startswith("https://") or not key:
        raise HTTPException(503, "Authentication configuration missing.")
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.get(url + "/auth/v1/user", headers={"apikey": key, "Authorization": auth})
    except httpx.HTTPError:
        raise HTTPException(503, "Account service unavailable.") from None
    if response.status_code != 200:
        raise HTTPException(401, "Session expired. Sign in again.")


app = FastAPI(title="TubeMind AI", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["Retry-After"],
)
app.include_router(health_router)
app.include_router(captions_router, dependencies=[Depends(require_account)])
app.include_router(analyses_router, dependencies=[Depends(require_account)])


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    fields = {error["loc"][-1] for error in exc.errors() if error["loc"]}
    if "transcript" in fields:
        detail = "Supply a non-empty plain-text transcript of at most 1,000,000 bytes."
    elif "video_url" in fields:
        detail = "Enter a valid HTTPS YouTube video link."
    else:
        detail = "Send a valid analysis request."
    return JSONResponse(status_code=422, content={"detail": detail})
