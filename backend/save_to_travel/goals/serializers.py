"""
Goals â€” Serializers
TravelGoalSerializer: full goal with computed fields for Module 3.
ContributionSerializer: logging a new contribution.
AIPlannerInputSerializer: validates the input to the AI planner endpoint.
"""
from datetime import date
from rest_framework import serializers
from .models import TravelGoal, SavingsContribution, ExchangeRate
from destinations.serializers import DestinationListSerializer


COST_FIELDS = [
    "cost_flights", "cost_return", "cost_accommodation",
    "cost_meals", "cost_activities", "cost_shopping",
    "cost_insurance", "cost_visa", "cost_pocket_money",
]


class ContributionSerializer(serializers.ModelSerializer):
    """
    goal is read_only â€” always set from the URL param in the view,
    never sent in the request body.
    """

    class Meta:
        model = SavingsContribution
        fields = [
            "id", "goal", "amount", "method",
            "date", "notes", "mpesa_code", "created_at",
        ]
        read_only_fields = ["id", "goal", "created_at"]

    def validate_amount(self, value):
        if value < 1:
            raise serializers.ValidationError("Amount must be at least ksh 1.")
        return value


class TravelGoalSerializer(serializers.ModelSerializer):
    """
    Full goal serializer used in Module 3 (tracker).
    Read-only computed fields (amount_saved, progress_percent, etc.) are
    annotated dynamically so they always reflect the latest contributions.
    """
    destination_detail = DestinationListSerializer(source="destination", read_only=True)
    amount_saved = serializers.IntegerField(read_only=True)
    amount_remaining = serializers.IntegerField(read_only=True)
    progress_percent = serializers.FloatField(read_only=True)
    days_remaining = serializers.SerializerMethodField()
    recent_contributions = ContributionSerializer(
        source="contributions", many=True, read_only=True
    )

    class Meta:
        model = TravelGoal
        fields = [
            "id", "destination", "destination_detail",
            "travellers", "nights", "target_date", "origin_city",
            "save_frequency", "source", "status", "color",
            # Cost items
            *COST_FIELDS, "opted_out_items",
            # Computed
            "total_goal_kes", "per_period_target_kes",
            "amount_saved", "amount_remaining", "progress_percent",
            "days_remaining", "recent_contributions",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "total_goal_kes", "per_period_target_kes",
            "amount_saved", "amount_remaining", "progress_percent",
            "days_remaining", "created_at", "updated_at",
        ]

    def get_days_remaining(self, obj):
        delta = obj.target_date - date.today()
        return max(0, delta.days)


class TravelGoalCreateSerializer(serializers.ModelSerializer):
    """
    Used when the AI planner creates a new goal (Module 2 â†’ Module 3 transfer).
    Validates all cost fields, sets user from request context.
    """

    class Meta:
        model = TravelGoal
        fields = [
            "destination", "travellers", "nights",
            "target_date", "origin_city", "save_frequency",
            *COST_FIELDS, "opted_out_items", "color",
        ]

    def validate_target_date(self, value):
        if value <= date.today():
            raise serializers.ValidationError("Target date must be in the future.")
        return value

    def create(self, validated_data):
        validated_data["user"] = self.context["request"].user
        validated_data["source"] = "ai_planner"
        return super().create(validated_data)


class AIPlannerInputSerializer(serializers.Serializer):
    """
    Validates the JSON body sent to POST /api/v1/goals/ai-plan/.
    The AI planner endpoint receives this, calls OpenAI, and returns
    a structured saving plan (which the frontend shows before the user accepts).
    """
    destination_id = serializers.IntegerField()
    nights = serializers.IntegerField(min_value=1, max_value=30, default=5)
    travellers = serializers.IntegerField(min_value=1, max_value=20)
    travel_date = serializers.DateField()
    save_frequency = serializers.ChoiceField(choices=["daily", "weekly", "monthly"])
    origin_city = serializers.CharField(max_length=100)
    # Items the user toggled OFF
    opted_out_items = serializers.ListField(
        child=serializers.ChoiceField(choices=COST_FIELDS),
        default=list,
        required=False,
    )
    # Allow manual cost overrides (user edited a pre-filled field)
    cost_overrides = serializers.DictField(
        child=serializers.IntegerField(min_value=0),
        required=False,
        default=dict,
    )

    def validate_travel_date(self, value):
        from datetime import date
        if value <= date.today():
            raise serializers.ValidationError("Travel date must be in the future.")
        return value

    message = serializers.CharField(
        max_length=500, required=False, default="",
        help_text="Optional freeform message from the chat input."
    )
