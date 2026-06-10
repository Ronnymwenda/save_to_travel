from rest_framework import serializers
from .models import Alert


class AlertSerializer(serializers.ModelSerializer):
    goal_name = serializers.SerializerMethodField()

    class Meta:
        model = Alert
        fields = [
            "id", "goal", "goal_name", "alert_type", "title",
            "message", "is_read", "delivery_channel", "metadata", "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def get_goal_name(self, obj):
        if obj.goal and obj.goal.destination:
            return obj.goal.destination.name
        return None