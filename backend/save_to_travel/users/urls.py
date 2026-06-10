from django.urls import path
from .views import (
    register_view,
    verify_registration_otp,
    login_view,
    verify_login_otp,
    forgot_password,
    verify_reset_otp,
    reset_password,
    resend_otp,
    profile_view,
)

urlpatterns = [
    path("register/",            register_view,            name="auth-register"),
    path("verify-registration/", verify_registration_otp,  name="auth-verify-registration"),
    path("login/",               login_view,               name="auth-login"),
    path("verify-login/",        verify_login_otp,         name="auth-verify-login"),
    path("forgot-password/",     forgot_password,          name="auth-forgot-password"),
    path("verify-reset-otp/",    verify_reset_otp,         name="auth-verify-reset-otp"),
    path("reset-password/",      reset_password,           name="auth-reset-password"),
    path("resend-otp/",          resend_otp,               name="auth-resend-otp"),
    path("profile/",             profile_view,             name="auth-profile"),
]
