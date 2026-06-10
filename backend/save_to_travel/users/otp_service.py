"""
OTP Service - handles generation, sending and verification of OTP codes.
"""
import random
import logging
from django.utils import timezone
from django.conf import settings

logger = logging.getLogger(__name__)


def generate_otp(length=6) -> str:
    return "".join([str(random.randint(0, 9)) for _ in range(length)])


def create_otp(user, method: str, purpose: str):
    from users.models import OTPVerification
    OTPVerification.objects.filter(
        user=user, purpose=purpose, is_used=False,
    ).update(is_used=True)
    code = generate_otp()
    otp = OTPVerification.objects.create(
        user=user, code=code, method=method, purpose=purpose,
    )
    return otp


def send_otp_email(user, otp):
    try:
        from django.core.mail import send_mail
        subject = "Save to Travel — Your verification code"
        message = (
            f"Hi {user.first_name or user.email},\n\n"
            f"Your Save to Travel verification code is:\n\n"
            f"    {otp.code}\n\n"
            f"This code expires in {getattr(settings, 'OTP_EXPIRY_MINUTES', 10)} minutes.\n\n"
            f"— Save to Travel Team"
        )
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info("OTP email sent to %s", user.email)
        return True
    except Exception as exc:
        logger.error("OTP email failed for %s: %s", user.email, exc)
        return False


def send_otp_sms(user, otp):
    try:
        import africastalking
        africastalking.initialize(
            settings.AFRICASTALKING_USERNAME,
            settings.AFRICASTALKING_API_KEY,
        )
        sms = africastalking.SMS
        phone = user.phone_number
        if not phone:
            logger.warning("No phone number for user %s", user.email)
            return False
        if not phone.startswith("+"):
            phone = f"+{phone}"
        message = (
            f"Your Save to Travel code is: {otp.code}. "
            f"Valid for {getattr(settings, 'OTP_EXPIRY_MINUTES', 10)} minutes."
        )
        response = sms.send(message, [phone])
        logger.info("OTP SMS sent to %s: %s", phone, response)
        return True
    except Exception as exc:
        logger.error("OTP SMS failed for %s: %s", user.email, exc)
        return False


def send_otp(user, method: str, purpose: str):
    otp = create_otp(user, method, purpose)
    if method == "email":
        success = send_otp_email(user, otp)
    elif method == "sms":
        success = send_otp_sms(user, otp)
    else:
        success = False
    return otp, success


def verify_otp(user, code: str, purpose: str) -> bool:
    from users.models import OTPVerification
    try:
        otp = OTPVerification.objects.filter(
            user=user, code=code, purpose=purpose, is_used=False,
        ).latest("created_at")
        if otp.is_valid:
            otp.is_used = True
            otp.save(update_fields=["is_used"])
            return True
        return False
    except OTPVerification.DoesNotExist:
        return False
