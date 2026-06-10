from django.contrib import admin
from .models import Destination, CityTransportSurcharge


class CityTransportSurchargeInline(admin.TabularInline):
    model = CityTransportSurcharge
    extra = 1


@admin.register(Destination)
class DestinationAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "trip_type", "best_season", "is_active", "is_international"]
    list_filter = ["trip_type", "best_season", "is_active", "is_international", "country"]
    search_fields = ["name", "country", "city"]
    inlines = [CityTransportSurchargeInline]
    readonly_fields = ["last_fetched", "created_at", "updated_at"]