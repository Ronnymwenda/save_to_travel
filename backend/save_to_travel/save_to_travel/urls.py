#Travel Savings System — Root URL Configuration
#All API routes are versioned under /api/v1/
#"""
from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView

from save_to_travel.admin_views import AdminOverviewView, AdminUsersView, AdminUserDetailView, AdminGoalsView, AdminDestinationsView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("api/v1/admin/users/", AdminUsersView.as_view(), name="admin-users"),
    path("api/v1/admin/users/<int:user_id>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
    path("api/v1/admin/goals/", AdminGoalsView.as_view(), name="admin-goals"),
    path("api/v1/admin/goals/<int:goal_id>/", AdminGoalsView.as_view(), name="admin-goal-detail"),
    path("api/v1/admin/destinations/", AdminDestinationsView.as_view(), name="admin-destinations"),
    path("api/v1/admin/destinations/<int:dest_id>/", AdminDestinationsView.as_view(), name="admin-destination-detail"),
    # Auth
    path("api/v1/auth/", include("users.urls")),

    #models
    path("api/v1/destinations/", include("destinations.urls")),
    path("api/v1/goals/", include("goals.urls")),
    path("api/v1/alerts/", include("alerts.urls")),
    # JWT refresh (standalone endpoint)
    path("api/v1/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
]
