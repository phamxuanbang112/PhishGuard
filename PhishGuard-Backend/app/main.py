from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.exceptions import HTTPException
from app.config import cfg
from app.routers import auth, checks, reports

app = FastAPI(
    title="PhishGuard · Nhóm 8",
    version="2.0",
    responses={
        code: {
            "description": msg,
            "content": {
                "application/json": {
                    "schema": {
                        "type": "object",
                        "properties": {"detail": {"type": "string"}},
                    }
                }
            },
        }
        for code, msg in [
            (401, "Cần đăng nhập"),
            (403, "Không có quyền"),
            (404, "Không tìm thấy"),
            (409, "Xung đột"),
            (422, "Sai dữ liệu"),
            (429, "Quá nhiều yêu cầu"),
            (503, "Lỗi dịch vụ"),
        ]
    },
)


def error(code, msg):
    return JSONResponse(
        {"detail": msg}, status_code=code, headers={"Cache-Control": "no-store"}
    )


@app.exception_handler(HTTPException)
async def http_error(request, exc):
    return error(exc.status_code, exc.detail)


@app.exception_handler(RequestValidationError)
async def bad_input(request, exc):
    return error(422, "Dữ liệu không hợp lệ")


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return error(409, "Dữ liệu trùng hoặc xung đột")


@app.exception_handler(SQLAlchemyError)
async def unavailable(request, exc):
    return error(503, "Cơ sở dữ liệu chưa sẵn sàng")


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method == "POST":
        if request.headers.get("origin") not in cfg.allowed:
            return error(403, "Origin không được phép")
        if (
            request.headers.get("content-type", "").split(";")[0].strip().lower()
            != "application/json"
        ):
            return error(422, "Cần application/json")
    try:
        res = await call_next(request)
    except Exception:
        return error(500, "Lỗi xử lý nội bộ")
    res.headers["Cache-Control"] = "no-store"
    return res


app.add_middleware(
    CORSMiddleware,
    allow_origins=cfg.allowed,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)
for r in (auth.router, checks.router, reports.router):
    app.include_router(r)
