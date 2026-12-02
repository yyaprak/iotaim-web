import logging
import os
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("iotaim-api")

TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA"

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "https://iotaim.com,https://www.iotaim.com,http://localhost:8080,http://127.0.0.1:8080",
    ).split(",")
    if origin.strip()
]

app = FastAPI(title="iotaim API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    vertical: str = Field(default="custom", max_length=64)
    message: str = Field(..., min_length=5, max_length=4000)
    turnstile_token: str = Field(..., min_length=10, max_length=4096)


async def verify_turnstile(token: str, remote_ip: Optional[str]) -> bool:
    """Verify Cloudflare Turnstile token server-side."""
    secret = os.getenv("TURNSTILE_SECRET_KEY", "")
    if not secret and os.getenv("ALLOW_TEST_TURNSTILE", "false").lower() == "true":
        secret = TURNSTILE_TEST_SECRET

    if not secret:
        logger.error("TURNSTILE_SECRET_KEY is not configured.")
        raise HTTPException(status_code=500, detail="Turnstile configuration error")

    payload = {"secret": secret, "response": token}
    if remote_ip:
        payload["remoteip"] = remote_ip

    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.post(TURNSTILE_VERIFY_URL, json=payload)
        resp.raise_for_status()
        data = resp.json()

    return bool(data.get("success", False))


async def send_contact_notification(item: ContactRequest) -> None:
    """Forward contact submission via Cloudflare Email Sending, Resend, or log."""
    cf_token = os.getenv("CF_EMAIL_API_TOKEN", "").strip()
    cf_account_id = os.getenv("CF_ACCOUNT_ID", "").strip()
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    to_email = os.getenv("CONTACT_TO_EMAIL", "info@iotaim.com").strip()
    from_email = os.getenv("CONTACT_FROM_EMAIL", "noreply@iotaim.com").strip()

    subject = f"[iotaim.com] Yeni İletişim: {item.name} ({item.vertical})"
    email_body = (
        f"Yeni iletişim formu mesajı (iotaim.com)\n\n"
        f"Ad Soyad: {item.name}\n"
        f"E-posta: {item.email}\n"
        f"İlgi Alanı: {item.vertical}\n\n"
        f"Mesaj:\n{item.message}\n"
    )

    if cf_token and cf_account_id:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"https://api.cloudflare.com/client/v4/accounts/{cf_account_id}/email/sending/send",
                headers={"Authorization": f"Bearer {cf_token}"},
                json={
                    "to": to_email,
                    "from": from_email,
                    "reply_to": str(item.email),
                    "subject": subject,
                    "text": email_body,
                },
            )
            resp.raise_for_status()
        return

    if resend_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}"},
                json={
                    "from": from_email,
                    "to": [to_email],
                    "reply_to": str(item.email),
                    "subject": subject,
                    "text": email_body,
                },
            )
            resp.raise_for_status()
        return

    logger.info(
        "Contact submission received (no email provider configured): name=%s email=%s vertical=%s",
        item.name,
        item.email,
        item.vertical,
    )


@app.get("/health")
async def health():
    return {"status": "ok", "service": "iotaim-api"}


@app.post("/api/contact")
async def submit_contact(payload: ContactRequest, request: Request):
    client_ip = request.headers.get("CF-Connecting-IP") or (
        request.client.host if request.client else None
    )

    is_valid = await verify_turnstile(payload.turnstile_token, client_ip)
    if not is_valid:
        raise HTTPException(status_code=400, detail="Turnstile verification failed")

    await send_contact_notification(payload)
    return {"ok": True}
