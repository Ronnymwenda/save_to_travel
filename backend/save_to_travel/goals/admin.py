from django.contrib import admin
from .models import TravelGoal, SavingsContribution, ExchangeRate


class ContributionInline(admin.TabularInline):
    model = SavingsContribution
    extra = 0
    readonly_fields = ["created_at"]


@admin.register(TravelGoal)
class TravelGoalAdmin(admin.ModelAdmin):
    list_display = [
        "user", "destination", "travellers", "target_date",
        "save_frequency", "total_goal_kes", "status"
    ]
    list_filter = ["status", "save_frequency", "source"]
    search_fields = ["user__email", "destination__name"]
    readonly_fields = ["total_goal_kes", "per_period_target_kes", "created_at", "updated_at"]
    inlines = [ContributionInline]


@admin.register(SavingsContribution)
class ContributionAdmin(admin.ModelAdmin):
    list_display = ["user", "goal", "amount", "method", "date"]
    list_filter = ["method", "date"]
    search_fields = ["user__email", "mpesa_code"]


@admin.register(ExchangeRate)
class ExchangeRateAdmin(admin.ModelAdmin):
    list_display = ["from_currency", "to_currency", "rate", "fetched_at"]
    ordering = ["-fetched_at"]