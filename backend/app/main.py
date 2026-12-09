"""FastAPI application entrypoint with CORS, lifecycle table creation, and safe error handling."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import configure_logging, get_settings
from app.database import init_db
from app.routers import ai, auth, resumes

logger = configure_logging()
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing ASCEND AI database tables...")
    init_db()
    logger.info("Startup complete. Gemini configured: %s", settings.is_gemini_configured)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "ASCEND AI — Your Career. Your Next Chapter. Truthful, evidence-backed "
        "AI resume builder API with FastAPI, SQLAlchemy, SQLite, ReportLab PDF export, and Google Gemini."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Resume-Page-Count", "X-Resume-Overflow"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = []
    for err in exc.errors():
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "body")
        msg = err.get("msg", "Invalid input")
        errors.append({"field": loc or "request", "message": msg})
    return JSONResponse(
        status_code=422,
        content={
            "detail": errors[0]["message"] if errors else "Validation error.",
            "errors": errors,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    if isinstance(exc, HTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    logger.exception("Unhandled server exception: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal error occurred. Please try again."},
    )


@app.get("/api/health", tags=["Health"])
def health_check() -> dict:
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "gemini_configured": settings.is_gemini_configured,
    }


app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(ai.router)
