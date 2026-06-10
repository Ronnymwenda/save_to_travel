from django.urls import path
from .views import AlertListView, AlertMarkReadView, mark_all_read

urlpatterns = [
    path("", AlertListView.as_view(), name="alert-list"),
    path("<int:pk>/read/", AlertMarkReadView.as_view(), name="alert-mark-read"),
    path("mark-all-read/", mark_all_read, name="alert-mark-all-read"),
]