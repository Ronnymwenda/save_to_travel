"""
Users - 2FA Views
Handles OTP sending and verification for registration, login and password reset.
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .models import User
from .otp_service import send_otp, verify_otp


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        "refresh": str(refresh),
        "access":  str(refresh.access_token),
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def register_view(request):
    from .serializers import UserRegistrationSerializer
    serializer = UserRegistrationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    user.is_active = True
    user.is_email_verified = False
    user.save()
    otp, success = send_otp(user, "email", "registration")
    return Response({
        "message": "Account created. OTP sent to your email.",
        "user_id": user.id,
        "email":   user.email,
        "otp_required": True,
    }, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_registration_otp(request):
    user_id = request.data.get("user_id")
    code    = request.data.get("code", "").strip()
    if not user_id or not code:
        return Response({"detail": "user_id and code are required."}, status=400)
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=404)
    if verify_otp(user, code, "registration"):
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
        tokens = get_tokens_for_user(user)
        return Response({
            "message": "Account verified successfully!",
            "access":  tokens["access"],
            "refresh": tokens["refresh"],
            "user": {
                "id":         user.id,
                "email":      user.email,
                "first_name": user.first_name,
                "last_name":  user.last_name,
                "home_city":  user.home_city,
            }
        })
    return Response({"detail": "Invalid or expired OTP."}, status=400)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    email    = request.data.get("email", "").strip().lower()
    password = request.data.get("password", "")
    if not email or not password:
        return Response({"detail": "Email and password are required."}, status=400)
    user = authenticate(request, username=email, password=password)
    if not user:
        return Response({"detail": "Invalid email or password."}, status=401)
    if not user.is_active:
        return Response({"detail": "Account is disabled."}, status=403)
    otp, success = send_otp(user, "email", "login")
    return Response({
        "message": "OTP sent to your email. Please verify to continue.",
        "user_id": user.id,
        "otp_required": True,
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_login_otp(request):
    user_id = request.data.get("user_id")
    code    = request.data.get("code", "").strip()
    if not user_id or not code:
        return Response({"detail": "user_id and code are required."}, status=400)
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=404)
    if verify_otp(user, code, "login"):
        tokens = get_tokens_for_user(user)
        return Response({
            "message": "Login successful!",
            "access":  tokens["access"],
            "refresh": tokens["refresh"],
            "user": {
                "id":           user.id,
                "email":        user.email,
                "first_name":   user.first_name,
                "last_name":    user.last_name,
                "home_city":    user.home_city,
                "phone_number": user.phone_number,
                "is_staff":     user.is_staff,
                "is_superuser": user.is_superuser,
            }
        })
    return Response({"detail": "Invalid or expired OTP."}, status=400)


@api_view(["POST"])
@permission_classes([AllowAny])
def forgot_password(request):
    """
    POST /api/v1/auth/forgot-password/
    Step 1: Send password reset OTP to email.
    """
    email = request.data.get("email", "").strip().lower()
    if not email:
        return Response({"detail": "Email is required."}, status=400)
    try:
        user = User.objects.get(email=email, is_active=True)
    except User.DoesNotExist:
        # Return success even if email not found for security
        return Response({
            "message": "If an account exists with this email, you will receive a reset code.",
        })
    otp, success = send_otp(user, "email", "password_reset")
    return Response({
        "message": "Password reset code sent to your email.",
        "user_id": user.id,
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_reset_otp(request):
    """
    POST /api/v1/auth/verify-reset-otp/
    Step 2: Verify OTP before allowing password reset.
    """
    user_id = request.data.get("user_id")
    code    = request.data.get("code", "").strip()
    if not user_id or not code:
        return Response({"detail": "user_id and code are required."}, status=400)
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=404)
    if verify_otp(user, code, "password_reset"):
        return Response({
            "message": "OTP verified. You can now reset your password.",
            "user_id": user.id,
            "verified": True,
        })
    return Response({"detail": "Invalid or expired OTP."}, status=400)


@api_view(["POST"])
@permission_classes([AllowAny])
def reset_password(request):
    """
    POST /api/v1/auth/reset-password/
    Step 3: Set new password after OTP verification.
    """
    user_id     = request.data.get("user_id")
    new_password = request.data.get("new_password", "")
    confirm     = request.data.get("confirm_password", "")

    if not user_id or not new_password:
        return Response({"detail": "user_id and new_password are required."}, status=400)
    if len(new_password) < 8:
        return Response({"detail": "Password must be at least 8 characters."}, status=400)
    if new_password != confirm:
        return Response({"detail": "Passwords do not match."}, status=400)

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=404)

    user.set_password(new_password)
    user.save()

    # Send confirmation email
    try:
        from django.core.mail import send_mail
        from django.conf import settings as django_settings
        send_mail(
            subject="Save to Travel — Password changed successfully",
            message=(
                f"Hi {user.first_name or user.email},\n\n"
                f"Your Save to Travel password was changed successfully.\n\n"
                f"If you did not make this change, please contact us immediately.\n\n"
                f"— Save to Travel Team"
            ),
            from_email=django_settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except Exception:
        pass

    return Response({"message": "Password reset successful! You can now sign in."})


@api_view(["POST"])
@permission_classes([AllowAny])
def resend_otp(request):
    user_id = request.data.get("user_id")
    purpose = request.data.get("purpose", "login")
    if not user_id:
        return Response({"detail": "user_id is required."}, status=400)
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"detail": "User not found."}, status=404)
    otp, success = send_otp(user, "email", purpose)
    return Response({"message": "OTP resent to your email."})


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def profile_view(request):
    from .serializers import UserProfileSerializer
    if request.method == "GET":
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data)
    serializer = UserProfileSerializer(
        request.user, data=request.data, partial=True
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
