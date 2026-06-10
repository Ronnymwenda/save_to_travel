from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["email", "username", "home_city", "sms_alerts", "email_alerts", "is_staff"]
    list_filter = ["home_city", "is_staff", "is_active"]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Travel Profile", {"fields": ("home_city", "phone", "sms_alerts", "email_alerts", "push_alerts")}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("Travel Profile", {"fields": ("home_city", "phone", "email")}),
    )