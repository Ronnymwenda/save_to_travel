"""
M-Pesa Daraja API Service
Handles STK Push for savings contributions.
"""
import base64
import logging
import requests
from datetime import datetime
from django.conf import settings

logger = logging.getLogger(__name__)


def get_mpesa_token() -> str:
    """Gets OAuth token from Safaricom Daraja API."""
    consumer_key    = settings.MPESA_CONSUMER_KEY
    consumer_secret = settings.MPESA_CONSUMER_SECRET
    api_url         = settings.MPESA_AUTH_URL

    credentials = base64.b64encode(
        f"{consumer_key}:{consumer_secret}".encode()
    ).decode()

    try:
        response = requests.get(
            api_url,
            headers={"Authorization": f"Basic {credentials}"},
            timeout=10,
        )
        response.raise_for_status()
        return response.json().get("access_token", "")
    except Exception as exc:
        logger.error("M-Pesa token error: %s", exc)
        raise


def generate_password(shortcode: str, passkey: str, timestamp: str) -> str:
    """Generates M-Pesa STK push password."""
    raw = f"{shortcode}{passkey}{timestamp}"
    return base64.b64encode(raw.encode()).decode()


def stk_push(phone: str, amount: int, goal_id: int, goal_name: str) -> dict:
    """
    Initiates M-Pesa STK Push to user phone.
    Returns dict with CheckoutRequestID and ResponseCode.
    """
    token     = get_mpesa_token()
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    shortcode = settings.MPESA_SHORTCODE
    passkey   = settings.MPESA_PASSKEY
    password  = generate_password(shortcode, passkey, timestamp)

    # Normalise phone number
    phone = phone.strip().replace(" ", "").replace("-", "")
    if phone.startswith("0"):
        phone = "254" + phone[1:]
    elif phone.startswith("+"):
        phone = phone[1:]

    payload = {
        "BusinessShortCode": shortcode,
        "Password":          password,
        "Timestamp":         timestamp,
        "TransactionType":   "CustomerPayBillOnline",
        "Amount":            int(amount),
        "PartyA":            phone,
        "PartyB":            shortcode,
        "PhoneNumber":       phone,
        "CallBackURL":       settings.MPESA_CALLBACK_URL,
        "AccountReference":  f"Goal-{goal_id}",
        "TransactionDesc":   f"Saving for {goal_name[:20]}",
    }

    try:
        response = requests.post(
            settings.MPESA_STK_URL,
            json=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type":  "application/json",
            },
            timeout=15,
        )
        response.raise_for_status()
        result = response.json()
        logger.info("STK Push sent to %s for goal %s: %s", phone, goal_id, result)
        return result
    except Exception as exc:
        logger.error("STK Push error: %s", exc)
        raise
