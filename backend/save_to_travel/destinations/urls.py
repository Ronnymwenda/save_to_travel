from django.urls import path
from .views import (
    DestinationListView,
    DestinationDetailView,
    PublicDestinationListView,
    public_chat,
)

urlpatterns = [
    path("", DestinationListView.as_view(), name="destination-list"),
    path("public/", PublicDestinationListView.as_view(), name="destination-public"),
    path("chat/", public_chat, name="destination-chat"),
    path("<int:pk>/", DestinationDetailView.as_view(), name="destination-detail"),
]