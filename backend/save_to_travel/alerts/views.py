"""
Alerts — Views (Module 4)
Read-only list of alerts for the authenticated user.
PATCH endpoint marks alerts as read.
"""
from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from .models import Alert
from .serializers import AlertSerializer


class AlertListView(generics.ListAPIView):
    """
    GET /api/v1/alerts/
    Returns all alerts for the authenticated user, newest first.
    ?unread_only=true filters to unread alerts only.
    """
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Alert.objects.filter(user=self.request.user)
        if self.request.query_params.get("unread_only") == "true":
            queryset = queryset.filter(is_read=False)
        return queryset


class AlertMarkReadView(generics.UpdateAPIView):
    """
    PATCH /api/v1/alerts/<id>/read/
    Marks a single alert as read.
    """
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Alert.objects.filter(user=self.request.user)

    def partial_update(self, request, *args, **kwargs):
        alert = self.get_object()
        alert.is_read = True
        alert.save(update_fields=["is_read"])
        return Response(AlertSerializer(alert).data)


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def mark_all_read(request):
    """POST /api/v1/alerts/mark-all-read/ — marks all user alerts as read."""
    updated = Alert.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return Response({"marked_read": updated}, status=status.HTTP_200_OK)