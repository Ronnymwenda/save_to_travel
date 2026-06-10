"""
Users - Serializers
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Registers a new user for 2FA flow."""
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = [
            "id", "email", "username", "first_name", "last_name",
            "home_city", "phone_number", "password",
        ]

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def create(self, validated_data):
        password = validated_data.pop("password")
        # Set username to email if not provided
        if not validated_data.get("username"):
            validated_data["username"] = validated_data["email"]
        user = User(**validated_data)
        user.set_password(password)
        user.is_active = True
        user.save()
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    """Read/update the authenticated user profile."""

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name",
            "home_city", "phone_number",
            "is_email_verified", "is_phone_verified",
        ]
        read_only_fields = ["id", "email", "is_email_verified", "is_phone_verified"]


class UserSummarySerializer(serializers.ModelSerializer):
    """Lightweight user info for embedding in nested responses."""

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "home_city"]
        read_only_fields = fields


class AIPlannerInputSerializer(serializers.Serializer):
    """Input for AI planner endpoint."""
    destination_id  = serializers.IntegerField()
    nights          = serializers.IntegerField(min_value=1, max_value=30, default=5)
    travellers      = serializers.IntegerField(min_value=1, max_value=20, default=1)
    travel_date     = serializers.DateField()
    save_frequency  = serializers.ChoiceField(choices=["daily", "weekly", "monthly"])
    origin_city     = serializers.CharField(default="Nairobi")
    opted_out_items = serializers.ListField(
        child=serializers.CharField(), required=False, default=list
    )
    cost_overrides  = serializers.DictField(
        child=serializers.IntegerField(), required=False, default=dict
    )
