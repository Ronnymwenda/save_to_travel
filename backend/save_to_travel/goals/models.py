"""
Goals — Models
TravelGoal: one per user trip (pre-filled from AI planner in Module 2).
SavingsContribution: each payment logged by the user toward a goal.
ExchangeRate: daily cached rates for international destinations.
"""
from django.db import models
from django.contrib.auth import get_user_model
from django.core.validators import MinValueValidator
from destinations.models import Destination

User = get_user_model()


class TravelGoal(models.Model):
    """
    One row per trip a user is saving for.
    Created automatically when the user clicks "Accept plan" in Module 2.
    All cost fields are stored individually so Module 3 can show the breakdown.
    """

    FREQUENCY_CHOICES = [
        ("daily", "Daily"),
        ("weekly", "Weekly"),
        ("monthly", "Monthly"),
    ]

    STATUS_CHOICES = [
        ("active", "Active"),
        ("completed", "Completed"),
        ("paused", "Paused"),
        ("archived", "Archived"),
    ]

    SOURCE_CHOICES = [
        ("ai_planner", "AI Planner"),
        ("manual", "Manual"),
    ]

    # Ownership
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="travel_goals")
    destination = models.ForeignKey(
        Destination, on_delete=models.SET_NULL, null=True, related_name="goals"
    )

    # Trip details (set by AI planner)
    travellers = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1)])
    nights = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1)])
    target_date = models.DateField(help_text="Intended travel date. Saving plan calculates from today → this date.")
    origin_city = models.CharField(max_length=100, default="Nairobi")
    save_frequency = models.CharField(max_length=10, choices=FREQUENCY_CHOICES, default="monthly")
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="ai_planner")

    # Individual cost items (kes) — populated by AI planner
    # Items the user toggled OFF are stored as 0 and shown as "cover separately"
    cost_flights = models.PositiveIntegerField(default=0)
    cost_return = models.PositiveIntegerField(default=0)
    cost_accommodation = models.PositiveIntegerField(default=0)
    cost_meals = models.PositiveIntegerField(default=0)
    cost_activities = models.PositiveIntegerField(default=0)
    cost_shopping = models.PositiveIntegerField(default=0)
    cost_insurance = models.PositiveIntegerField(default=0)
    cost_visa = models.PositiveIntegerField(default=0)
    cost_pocket_money = models.PositiveIntegerField(default=0)

    # Tracks which items the user toggled OFF (stored as JSON list of field names)
    opted_out_items = models.JSONField(
        default=list,
        help_text='e.g. ["cost_shopping", "cost_insurance"] — these appear greyed in Module 3.'
    )

    # Computed totals (cached for performance; recalculated on save)
    total_goal_kes = models.PositiveIntegerField(default=0)
    per_period_target_kes = models.PositiveIntegerField(
        default=0,
        help_text="Daily / weekly / monthly saving target depending on save_frequency."
    )

    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    color = models.CharField(
        max_length=7, default="#10B981",
        help_text="Hex colour used consistently across all goal UI elements."
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Travel Goal"
        verbose_name_plural = "Travel Goals"
        ordering = ["-created_at"]

    def __str__(self):
        dest_name = self.destination.name if self.destination else "Unknown"
        return f"{self.user.email} → {dest_name} ({self.target_date})"

    # ── Computed properties ────────────────────────────────────────────────

    @property
    def amount_saved(self) -> int:
        """Sum of all confirmed contributions toward this goal."""
        return self.contributions.aggregate(
            total=models.Sum("amount")
        )["total"] or 0

    @property
    def amount_remaining(self) -> int:
        return max(0, self.total_goal_kes - self.amount_saved)

    @property
    def progress_percent(self) -> float:
        if self.total_goal_kes == 0:
            return 0.0
        return round((self.amount_saved / self.total_goal_kes) * 100, 1)

    # ── Business logic ─────────────────────────────────────────────────────

    def recalculate_totals(self):
        """
        Sums all active cost items and recalculates the per-period target.
        Safe to call during the initial save() before the object has a pk �
        uses total_goal_kes instead of amount_remaining in that case.
        """
        from datetime import date
        from math import ceil

        cost_fields = [
            "cost_flights", "cost_return", "cost_accommodation",
            "cost_meals", "cost_activities", "cost_shopping",
            "cost_insurance", "cost_visa", "cost_pocket_money",
        ]
        self.total_goal_kes = sum(getattr(self, f) for f in cost_fields)

        today = date.today()
        if self.target_date > today:
            days_remaining = (self.target_date - today).days
            # Guard against DB query before pk is assigned (first save).
            if self.pk:
                remaining = self.amount_remaining
            else:
                remaining = self.total_goal_kes

            if self.save_frequency == "daily":
                self.per_period_target_kes = ceil(remaining / max(days_remaining, 1))
            elif self.save_frequency == "weekly":
                weeks = max(days_remaining // 7, 1)
                self.per_period_target_kes = ceil(remaining / weeks)
            else:  # monthly
                months = max(days_remaining // 30, 1)
                self.per_period_target_kes = ceil(remaining / months)

    def save(self, *args, **kwargs):
        self.recalculate_totals()
        super().save(*args, **kwargs)


class SavingsContribution(models.Model):
    """
    Each payment logged by the user toward a goal.
    Supports M-Pesa, bank transfer, and cash contributions.
    """

    METHOD_CHOICES = [
        ("mpesa", "M-Pesa"),
        ("bank", "Bank Transfer"),
        ("cash", "Cash"),
        ("standing_order", "Standing Order"),
    ]

    goal = models.ForeignKey(TravelGoal, on_delete=models.CASCADE, related_name="contributions")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="contributions")
    amount = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, default="mpesa")
    date = models.DateField()
    notes = models.CharField(max_length=500, blank=True)
    mpesa_code = models.CharField(
        max_length=50, blank=True,
        help_text="M-Pesa transaction confirmation code, if applicable."
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Savings Contribution"
        verbose_name_plural = "Savings Contributions"
        ordering = ["-date", "-created_at"]

    def __str__(self):
        return f"kes {self.amount:,} → {self.goal} on {self.date}"


class ExchangeRate(models.Model):
    """
    Daily cached exchange rates fetched from ExchangeRate-API.
    Used when a goal involves an international destination priced in USD/TZS/UGX.
    """
    from_currency = models.CharField(max_length=3)
    to_currency = models.CharField(max_length=3)
    rate = models.DecimalField(max_digits=12, decimal_places=6)
    fetched_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Exchange Rate"
        verbose_name_plural = "Exchange Rates"
        ordering = ["-fetched_at"]
        get_latest_by = "fetched_at"

    def __str__(self):
        return f"{self.from_currency}/{self.to_currency} = {self.rate} (fetched {self.fetched_at:%Y-%m-%d})"