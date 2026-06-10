from django.conf import settings
"""
Users â€” Custom User Model
Extends AbstractUser to add home city (required for personalised cost estimates)
and notification preferences.
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Custom user extending Django's AbstractUser.
    home_city is critical â€” every cost estimate in Module 1 and 2 personalises
    based on the user's origin city (e.g. Meru vs Nairobi to Zanzibar differ in transport).
    """

    CITY_CHOICES = [
        ("Nairobi", "Nairobi"),
        ("Mombasa", "Mombasa"),
        ("Kisumu", "Kisumu"),
        ("Nakuru", "Nakuru"),
        ("Eldoret", "Eldoret"),
        ("Meru", "Meru"),
        ("Thika", "Thika"),
        ("Malindi", "Malindi"),
        ("Kampala", "Kampala"),
        ("Dar es Salaam", "Dar es Salaam"),
        ("Other", "Other"),
    ]

    email = models.EmailField(unique=True)
    phone_number = models.CharField(
        max_length=15,
        blank=True,
        null=True,
        help_text="Phone number with country code e.g. +254712345678",
    )
    is_phone_verified = models.BooleanField(default=False)
    is_email_verified = models.BooleanField(default=False)
    home_city = models.CharField(
        max_length=100,
        choices=CITY_CHOICES,
        default="Nairobi",
        help_text="Used to personalise transport cost estimates.",
    )
    phone = models.CharField(
        max_length=20,
        blank=True,
        help_text="E.164 format, e.g. +254712345678. Used for SMS alerts.",
    )
    # Notification preferences
    sms_alerts = models.BooleanField(default=False)
    email_alerts = models.BooleanField(default=True)
    push_alerts = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "home_city"]

    class Meta:
        verbose_name = "User"
        verbose_name_plural = "Users"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_full_name() or self.email} ({self.home_city})"





class OTPVerification(models.Model):
    """Stores OTP codes for 2FA verification."""

    METHOD_CHOICES = [
        ("email", "Email"),
        ("sms",   "SMS"),
    ]

    PURPOSE_CHOICES = [
        ("registration",   "Registration"),
        ("login",          "Login"),
        ("password_reset", "Password Reset"),
    ]

    user       = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="otp_verifications",
    )
    code       = models.CharField(max_length=6)
    method     = models.CharField(max_length=10, choices=METHOD_CHOICES)
    purpose    = models.CharField(max_length=20,  choices=PURPOSE_CHOICES)
    is_used    = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.expires_at:
            from datetime import timedelta
            from django.utils import timezone
            self.expires_at = timezone.now() + timedelta(
                minutes=getattr(settings, "OTP_EXPIRY_MINUTES", 10)
            )
        super().save(*args, **kwargs)

    @property
    def is_expired(self):
        from django.utils import timezone
        return timezone.now() > self.expires_at

    @property
    def is_valid(self):
        return not self.is_used and not self.is_expired

    def __str__(self):
        return f"{self.user.email} - {self.method} - {self.purpose}"

