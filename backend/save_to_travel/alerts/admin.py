from django.contrib import admin
from .models import Alert

@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ["user", "alert_type", "title", "is_read", "delivery_channel", "created_at"]
    list_filter = ["alert_type", "is_read", "delivery_channel"]
    search_fields = ["user__email", "title", "message"]
    readonly_fields = ["created_at"]