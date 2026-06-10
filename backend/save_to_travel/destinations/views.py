from rest_framework.response import Response
"""
Destinations — Views (Module 1)
Destination catalogue browsing with filtering via DRF built-in filter backends.
"""
from rest_framework import generics, permissions, filters
from .models import Destination
from .serializers import DestinationListSerializer, DestinationDetailSerializer
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny


class DestinationListView(generics.ListAPIView):
    """
    GET /api/v1/destinations/
    Query params:
      ?trip_type=beach|safari|city
      ?is_international=true|false
      ?search=zanzibar
    """
    serializer_class = DestinationListSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "country", "city", "trip_type"]
    ordering_fields = ["name", "country"]
    ordering = ["name"]

    def get_queryset(self):
        queryset = Destination.objects.filter(is_active=True)

        trip_type = self.request.query_params.get("trip_type")
        if trip_type:
            queryset = queryset.filter(trip_type=trip_type)

        is_international = self.request.query_params.get("is_international")
        if is_international is not None:
            queryset = queryset.filter(is_international=is_international.lower() == "true")

        return queryset


class DestinationDetailView(generics.RetrieveAPIView):
    """
    GET /api/v1/destinations/<id>/
    Full destination data — used when entering Module 2.
    """
    queryset = Destination.objects.filter(is_active=True)
    serializer_class = DestinationDetailSerializer
    permission_classes = [permissions.IsAuthenticated]

class PublicDestinationListView(generics.ListAPIView):
    """
    GET /api/v1/destinations/public/
    Public endpoint — no authentication required.
    Used by the landing page before user logs in.
    """
    serializer_class = DestinationListSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "country", "city", "trip_type"]
    ordering = ["name"]

    def get_queryset(self):
        queryset = Destination.objects.filter(is_active=True)
        trip_type = self.request.query_params.get("trip_type")
        if trip_type:
            queryset = queryset.filter(trip_type=trip_type)
        return queryset


@api_view(['POST'])
@permission_classes([AllowAny])
def public_chat(request):
    from goals.ai_service import chat_response_with_history
    from destinations.models import Destination

    message = request.data.get('message', '').strip()
    history = request.data.get('history', [])

    if not message:
        return Response({'detail': 'message required'}, status=400)

    destinations = Destination.objects.filter(is_active=True).values(
        'name', 'country', 'trip_type', 'best_season',
        'est_flights_kes', 'est_return_kes',
        'est_accom_per_night_kes', 'est_meals_per_day_kes',
        'est_activities_total_kes', 'ai_insight',
    )

    dest_list = []
    for d in destinations:
        total = (
            (d['est_flights_kes'] + d['est_return_kes']) +
            (d['est_accom_per_night_kes'] * 5) +
            (d['est_meals_per_day_kes'] * 5) +
            d['est_activities_total_kes']
        )
        dest_list.append(
            f"- {d['name']}, {d['country']} ({d['trip_type']}) | "
            f"kes {total:,} total | Best: {d['best_season']} | "
            f"Tip: {d['ai_insight']}"
        )

    context = {
        'source': 'public_chatbot',
        'available_destinations': "\n".join(dest_list[:60]),
    }

    reply = chat_response_with_history(message, history, context)
    return Response({'reply': reply})