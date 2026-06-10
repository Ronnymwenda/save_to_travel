from django.urls import path
from .views import (
    SavingOptionsView,
    AIPlannerView,
    AIChatView,
    TravelGoalListCreateView,
    TravelGoalDetailView,
    ContributionCreateView,
    ContributionListView,
    MpesaSTKPushView,
    MpesaCallbackView,
)

urlpatterns = [
    path("saving-options/",                  SavingOptionsView.as_view(),      name="saving-options"),
    path("ai-plan/",                         AIPlannerView.as_view(),          name="ai-plan"),
    path("ai-chat/",                         AIChatView.as_view(),             name="ai-chat"),
    path("",                                 TravelGoalListCreateView.as_view(), name="goal-list-create"),
    path("<int:pk>/",                        TravelGoalDetailView.as_view(),   name="goal-detail"),
    path("<int:goal_id>/contributions/",     ContributionCreateView.as_view(), name="contribution-create"),
    path("contributions/",                   ContributionListView.as_view(),   name="contribution-list"),
    path("<int:goal_id>/mpesa/stk/",         MpesaSTKPushView.as_view(),       name="mpesa-stk-push"),
    path("mpesa/callback/",                  MpesaCallbackView.as_view(),      name="mpesa-callback"),
]
