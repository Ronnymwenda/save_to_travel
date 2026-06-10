"""
Destinations — Models
Auto-populated nightly from external APIs. Seed data ensures the app
works even when all external APIs are unavailable.
"""
from django.db import models


class Destination(models.Model):
    """
    A travel destination. All cost fields store ksh estimates.
    Per-person costs are multiplied by traveller count in Module 2.
    Per-night costs are multiplied by nights × travellers.
    """

    TRIP_TYPE_CHOICES = [
        ("beach", "Beach"),
        ("safari", "Safari"),
        ("city", "City"),
        ("mountain", "Mountain"),
        ("cultural", "Cultural"),
        ("adventure", "Adventure"),
    ]

    BEST_SEASON_CHOICES = [
        ("Jan-Mar", "January–March"),
        ("Apr-Jun", "April–June"),
        ("Jun-Oct", "June–October"),
        ("Jul-Sep", "July–September"),
        ("Oct-Dec", "October–December"),
        ("Year-round", "Year-round"),
    ]

    # Identity
    name = models.CharField(max_length=200)
    country = models.CharField(max_length=100)
    city = models.CharField(max_length=200, blank=True)
    trip_type = models.CharField(max_length=50, choices=TRIP_TYPE_CHOICES, default="city")
    description = models.TextField(blank=True)
    ai_insight = models.TextField(blank=True, help_text="AI-generated travel tip shown in Module 1 cards.")

    # Cost estimates in ksh (base: 1 person from Nairobi)
    # Module 2 adds city surcharges from origin_city adjustments
    est_flights_kes = models.PositiveIntegerField(default=0, help_text="One-way flight kes, 1 person from Nairobi")
    est_return_kes = models.PositiveIntegerField(default=0, help_text="Return flight kes, 1 person")
    est_accom_per_night_kes = models.PositiveIntegerField(default=0, help_text="Accommodation per night kes")
    est_meals_per_day_kes = models.PositiveIntegerField(default=0, help_text="Meals per day per person kes")
    est_activities_total_kes = models.PositiveIntegerField(default=0, help_text="Activities total for a standard trip")
    est_visa_kes = models.PositiveIntegerField(default=0, help_text="Visa fee per person (0 if visa-free)")

    # Seasonal data
    best_season = models.CharField(max_length=50, choices=BEST_SEASON_CHOICES, default="Jun-Oct")
    best_months_detail = models.JSONField(
        default=list,
        help_text="[{month: 'Jun', label: 'Best price', type: 'best_price'}, ...]"
    )

    # Media
    photo_url = models.URLField(blank=True)
    photo_credit = models.CharField(max_length=200, blank=True)

    # Metadata
    is_active = models.BooleanField(default=True)
    is_international = models.BooleanField(default=False)
    last_fetched = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Destination"
        verbose_name_plural = "Destinations"
        ordering = ["country", "name"]

    def __str__(self):
        return f"{self.name}, {self.country} ({self.trip_type})"

    def estimated_total_kes(self, travellers: int = 1, nights: int = 5) -> int:
        """
        Quick estimate for a standard trip.
        Used for Module 1 card display (assumes 1 person, 5 nights).
        Full calculation with user-chosen items happens in Module 2.
        """
        return (
            (self.est_flights_kes + self.est_return_kes + self.est_visa_kes) * travellers
            + self.est_accom_per_night_kes * nights * travellers
            + self.est_meals_per_day_kes * nights * travellers
            + self.est_activities_total_kes
        )


class CityTransportSurcharge(models.Model):
    """
    Stores the extra ksh cost to reach a destination from a non-Nairobi city.
    Example: Meru → Zanzibar costs ksh 8,000 more than Nairobi → Zanzibar.
    Module 2 adds this to the base flight estimate.
    """
    origin_city = models.CharField(max_length=100)
    destination = models.ForeignKey(
        Destination,
        on_delete=models.CASCADE,
        related_name="city_surcharges",
    )
    extra_cost_kes = models.IntegerField(
        default=0,
        help_text="Positive = more expensive, negative = cheaper than Nairobi base."
    )

    class Meta:
        unique_together = ["origin_city", "destination"]

    def __str__(self):
        return f"{self.origin_city} → {self.destination.name}: ksh {self.extra_cost_kes:+,}"