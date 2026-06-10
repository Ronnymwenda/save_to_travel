from django.db.models import Count, Sum
from django.utils import timezone
from datetime import timedelta
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAdminUser
from rest_framework import status

from users.models import User
from goals.models import TravelGoal, SavingsContribution
from destinations.models import Destination


class AdminOverviewView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        week_ago = timezone.now() - timedelta(days=7)
        total_users = User.objects.filter(is_superuser=False).count()
        new_users_week = User.objects.filter(is_superuser=False, date_joined__gte=week_ago).count()
        active_goals = TravelGoal.objects.filter(status="active").count()
        completed_goals = TravelGoal.objects.filter(status="completed").count()
        total_contributions = SavingsContribution.objects.count()
        new_contributions_week = SavingsContribution.objects.filter(created_at__gte=week_ago).count()
        total_saved = SavingsContribution.objects.aggregate(t=Sum("amount"))["t"] or 0

        top_destinations = list(
            Destination.objects.filter(is_active=True)
            .annotate(goal_count=Count("goals"))
            .order_by("-goal_count")[:5]
            .values("id", "name", "country", "city", "goal_count")
        )

        recent_contributions = []
        for c in SavingsContribution.objects.select_related("user", "goal", "goal__destination").order_by("-created_at")[:10]:
            dest_name = c.goal.destination.name if c.goal and c.goal.destination else "—"
            full_name = (c.user.get_full_name() or "").strip() or c.user.email
            parts = full_name.split()
            initials = "".join([p[0].upper() for p in parts[:2]])
            recent_contributions.append({
                "id": c.id,
                "user_name": full_name,
                "user_email": c.user.email,
                "user_initials": initials,
                "destination": dest_name,
                "amount": float(c.amount),
                "method": c.method or "M-Pesa",
                "date": c.date.strftime("%d %b %Y") if c.date else "",
                "created_at": c.created_at.strftime("%d %b %Y"),
            })

        recent_users = []
        for u in User.objects.filter(is_superuser=False).order_by("-date_joined")[:8]:
            full_name = (u.get_full_name() or "").strip() or u.email
            parts = full_name.split()
            initials = "".join([p[0].upper() for p in parts[:2]])
            goal_count = TravelGoal.objects.filter(user=u).count()
            recent_users.append({
                "id": u.id, "name": full_name, "email": u.email,
                "initials": initials, "is_active": u.is_active,
                "goal_count": goal_count,
                "date_joined": u.date_joined.strftime("%d %b %Y"),
            })

        return Response({
            "stats": {
                "total_users": total_users, "new_users_week": new_users_week,
                "active_goals": active_goals, "completed_goals": completed_goals,
                "total_saved": float(total_saved), "total_contributions": total_contributions,
                "new_contributions_week": new_contributions_week,
            },
            "top_destinations": top_destinations,
            "recent_contributions": recent_contributions,
            "recent_users": recent_users,
        })


class AdminUsersView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        users = []
        for u in User.objects.filter(is_superuser=False).order_by("-date_joined"):
            full_name = (u.get_full_name() or "").strip() or u.email
            parts = full_name.split()
            initials = "".join([p[0].upper() for p in parts[:2]])
            goals = TravelGoal.objects.filter(user=u)
            total_saved = SavingsContribution.objects.filter(user=u).aggregate(t=Sum("amount"))["t"] or 0
            total_goal = goals.aggregate(t=Sum("total_goal_kes"))["t"] or 0
            destinations = list(goals.select_related("destination").values_list("destination__name", flat=True).distinct())
            users.append({
                "id": u.id, "name": full_name, "email": u.email,
                "initials": initials, "home_city": u.home_city or "—",
                "is_active": u.is_active, "is_email_verified": u.is_email_verified,
                "goal_count": goals.count(),
                "active_goal_count": goals.filter(status="active").count(),
                "total_saved": float(total_saved),
                "total_goal": float(total_goal),
                "destinations": [d for d in destinations if d],
                "date_joined": u.date_joined.strftime("%d %b %Y"),
                "phone": u.phone_number or u.phone or "—",
            })
        return Response({"total": len(users), "users": users})


class AdminUserDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, user_id):
        try:
            u = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=404)

        full_name = (u.get_full_name() or "").strip() or u.email
        parts = full_name.split()
        initials = "".join([p[0].upper() for p in parts[:2]])

        goals = []
        for g in TravelGoal.objects.filter(user=u).select_related("destination").order_by("-created_at"):
            amount_saved = SavingsContribution.objects.filter(goal=g).aggregate(t=Sum("amount"))["t"] or 0
            total = float(g.total_goal_kes) if g.total_goal_kes else 0
            progress = round((float(amount_saved) / total * 100), 1) if total > 0 else 0
            goals.append({
                "id": g.id,
                "destination": g.destination.name if g.destination else "—",
                "country": g.destination.country if g.destination else "—",
                "city": g.destination.city if g.destination else "—",
                "status": g.status,
                "total_goal_kes": total,
                "amount_saved": float(amount_saved),
                "progress": progress,
                "save_frequency": g.save_frequency,
                "target_date": g.target_date.strftime("%d %b %Y") if g.target_date else "—",
                "created_at": g.created_at.strftime("%d %b %Y"),
                "color": g.color or "#16a34a",
            })

        contributions = []
        for c in SavingsContribution.objects.filter(user=u).select_related("goal__destination").order_by("-created_at")[:20]:
            contributions.append({
                "id": c.id,
                "destination": c.goal.destination.name if c.goal and c.goal.destination else "—",
                "amount": float(c.amount),
                "method": c.method or "M-Pesa",
                "date": c.date.strftime("%d %b %Y") if c.date else "—",
            })

        total_saved = SavingsContribution.objects.filter(user=u).aggregate(t=Sum("amount"))["t"] or 0
        total_goal = TravelGoal.objects.filter(user=u).aggregate(t=Sum("total_goal_kes"))["t"] or 0

        return Response({
            "id": u.id, "name": full_name, "email": u.email,
            "initials": initials, "home_city": u.home_city or "—",
            "phone": u.phone_number or u.phone or "—",
            "is_active": u.is_active, "is_email_verified": u.is_email_verified,
            "date_joined": u.date_joined.strftime("%d %b %Y"),
            "total_saved": float(total_saved),
            "total_goal": float(total_goal),
            "goal_count": len(goals),
            "contribution_count": SavingsContribution.objects.filter(user=u).count(),
            "goals": goals,
            "contributions": contributions,
        })

    def patch(self, request, user_id):
        try:
            u = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=404)
        if "is_active" in request.data:
            u.is_active = request.data["is_active"]
        u.save()
        return Response({"success": True, "is_active": u.is_active})

    def delete(self, request, user_id):
        try:
            u = User.objects.get(id=user_id, is_superuser=False)
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=404)
        u.delete()
        return Response({"success": True})


class AdminGoalsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        goals = []
        for g in TravelGoal.objects.select_related("user", "destination").order_by("-created_at"):
            full_name = (g.user.get_full_name() or "").strip() or g.user.email
            amount_saved = SavingsContribution.objects.filter(goal=g).aggregate(t=Sum("amount"))["t"] or 0
            total = float(g.total_goal_kes) if g.total_goal_kes else 0
            progress = round((float(amount_saved) / total * 100), 1) if total > 0 else 0
            from datetime import date
            days_remaining = (g.target_date - date.today()).days if g.target_date else None
            goals.append({
                "id": g.id,
                "user_name": full_name,
                "user_email": g.user.email,
                "destination": g.destination.name if g.destination else "—",
                "country": g.destination.country if g.destination else "—",
                "status": g.status,
                "total_goal": total,
                "amount_saved": float(amount_saved),
                "progress": progress,
                "frequency": g.save_frequency,
                "target_date": g.target_date.strftime("%d %b %Y") if g.target_date else "—",
                "days_remaining": days_remaining,
                "color": g.color or "#16a34a",
            })
        return Response({"total": len(goals), "goals": goals})

    def delete(self, request, goal_id=None):
        if not goal_id:
            return Response({"error": "goal_id required"}, status=400)
        try:
            g = TravelGoal.objects.get(id=goal_id)
            g.delete()
            return Response({"success": True})
        except TravelGoal.DoesNotExist:
            return Response({"error": "Not found"}, status=404)


class AdminDestinationsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        dests = []
        for d in Destination.objects.annotate(goal_count=Count("goals")).order_by("-goal_count"):
            total_saved = SavingsContribution.objects.filter(goal__destination=d).aggregate(t=Sum("amount"))["t"] or 0
            dests.append({
                "id": d.id, "name": d.name, "country": d.country,
                "city": d.city, "trip_type": d.trip_type,
                "is_active": d.is_active, "is_international": d.is_international,
                "goal_count": d.goal_count,
                "total_saved": float(total_saved),
                "est_flights_kes": float(d.est_flights_kes) if d.est_flights_kes else 0,
                "best_season": d.best_season or "—",
                "photo_url": d.photo_url or "",
            })
        return Response({"total": len(dests), "destinations": dests})

    def patch(self, request, dest_id=None):
        if not dest_id:
            return Response({"error": "dest_id required"}, status=400)
        try:
            d = Destination.objects.get(id=dest_id)
        except Destination.DoesNotExist:
            return Response({"error": "Not found"}, status=404)
        for field in ["name", "country", "city", "is_active", "best_season"]:
            if field in request.data:
                setattr(d, field, request.data[field])
        d.save()
        return Response({"success": True, "id": d.id, "name": d.name, "is_active": d.is_active})

    def delete(self, request, dest_id=None):
        if not dest_id:
            return Response({"error": "dest_id required"}, status=400)
        try:
            d = Destination.objects.get(id=dest_id)
            d.delete()
            return Response({"success": True})
        except Destination.DoesNotExist:
            return Response({"error": "Not found"}, status=404)
