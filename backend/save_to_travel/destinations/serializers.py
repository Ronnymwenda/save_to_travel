"""
Destinations — Serializers
Module 1 uses DestinationListSerializer (lightweight for catalogue cards).
Module 2 uses DestinationDetailSerializer (full data including cost fields).
"""
from rest_framework import serializers
from .models import Destination, CityTransportSurcharge


class CityTransportSurchargeSerializer(serializers.ModelSerializer):
    class Meta:
        model = CityTransportSurcharge
        fields = ["origin_city", "extra_cost_kes"]


class DestinationListSerializer(serializers.ModelSerializer):
    """
    Used in Module 1 catalogue cards.
    Includes `estimated_total_kes` computed for 1 person, 5 nights from Nairobi.
    Frontend uses origin_city from the user profile to request city-specific totals.
    """
    estimated_total_kes = serializers.SerializerMethodField()

    class Meta:
        model = Destination
        fields = [
            "id", "name", "country", "city", "trip_type",
            "best_season", "photo_url", "ai_insight",
            "is_international", "estimated_total_kes",
        ]

    def get_estimated_total_kes(self, obj):
        return obj.estimated_total_kes(travellers=1, nights=5)


class DestinationDetailSerializer(serializers.ModelSerializer):
    """
    Full destination data used when entering Module 2.
    Includes all individual cost fields so the AI planner can recalculate
    with user-specified travellers, nights, and toggled items.
    """
    city_surcharges = CityTransportSurchargeSerializer(many=True, read_only=True)
    estimated_total_kes = serializers.SerializerMethodField()

    class Meta:
        model = Destination
        fields = [
            "id", "name", "country", "city", "trip_type",
            "description", "ai_insight",
            "est_flights_kes", "est_return_kes", "est_accom_per_night_kes",
            "est_meals_per_day_kes", "est_activities_total_kes", "est_visa_kes",
            "best_season", "best_months_detail",
            "photo_url", "photo_credit",
            "is_international", "city_surcharges", "estimated_total_kes",
        ]

    def get_estimated_total_kes(self, obj):
        return obj.estimated_total_kes(travellers=1, nights=5)