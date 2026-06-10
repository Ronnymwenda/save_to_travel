from django.shortcuts import get_object_or_404
"""
Goals - Views (Modules 2 & 3)
"""
import logging
from datetime import date

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from destinations.models import Destination
from .models import TravelGoal, SavingsContribution
from .serializers import (
    TravelGoalSerializer,
    TravelGoalCreateSerializer,
    ContributionSerializer,
    AIPlannerInputSerializer,
)
from .ai_service import generate_saving_plan, chat_response_with_history

logger = logging.getLogger(__name__)


class AIPlannerView(APIView):
    """
    POST /api/v1/goals/ai-plan/
    Generates a saving plan without writing to the database.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = AIPlannerInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            destination = Destination.objects.get(
                pk=data['destination_id'], is_active=True
            )
        except Destination.DoesNotExist:
            return Response(
                {'detail': 'Destination not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        plan = generate_saving_plan(
            destination=destination,
            travellers=data['travellers'],
            nights=data.get('nights', 5),
            travel_date=data['travel_date'],
            save_frequency=data['save_frequency'],
            origin_city=data['origin_city'],
            opted_out_items=data.get('opted_out_items', []),
            cost_overrides=data.get('cost_overrides', {}),
        )

        return Response(plan, status=status.HTTP_200_OK)


class AIChatView(APIView):
    """
    POST /api/v1/goals/ai-chat/
    Handles freeform chat with full conversation history.
    Also returns matched destinations from the database.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        message = request.data.get('message', '').strip()
        history = request.data.get('history', [])
        context = request.data.get('context', {})

        if not message:
            return Response(
                {'detail': 'message is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        selected_destination = context.get('selected_destination')

        if not selected_destination:
            destinations = Destination.objects.filter(is_active=True).values(
                'name', 'country', 'trip_type', 'best_season',
                'est_flights_kes', 'est_return_kes',
                'est_accom_per_night_kes', 'est_meals_per_day_kes',
                'est_activities_total_kes',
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
                    f"kes {total:,} | Best: {d['best_season']}"
                )

            context['available_destinations'] = "\n".join(dest_list[:60])

        context['user_city'] = request.user.home_city

        reply = chat_response_with_history(message, history, context)

        # Find matched destinations from the reply
        matched_destinations = []
        if not selected_destination:
            all_destinations = Destination.objects.filter(is_active=True)
            for dest in all_destinations:
                if dest.name.lower() in reply.lower():
                    matched_destinations.append({
                        'id': dest.id,
                        'name': dest.name,
                        'country': dest.country,
                        'city': dest.city,
                        'trip_type': dest.trip_type,
                        'best_season': dest.best_season,
                        'photo_url': dest.photo_url,
                        'ai_insight': dest.ai_insight,
                        'description': dest.description,
                        'estimated_total_kes': dest.estimated_total_kes(),
                        'best_months_detail': dest.best_months_detail,
                        'est_flights_kes': dest.est_flights_kes,
                        'est_return_kes': dest.est_return_kes,
                        'est_accom_per_night_kes': dest.est_accom_per_night_kes,
                        'est_meals_per_day_kes': dest.est_meals_per_day_kes,
                        'est_activities_total_kes': dest.est_activities_total_kes,
                        'est_visa_kes': dest.est_visa_kes,
                    })

        return Response({
            'reply': reply,
            'matched_destinations': matched_destinations[:3],
        }, status=status.HTTP_200_OK)


class TravelGoalListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/v1/goals/       - list user goals
    POST /api/v1/goals/       - create a new goal
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TravelGoalCreateSerializer
        return TravelGoalSerializer

    def get_queryset(self):
        return TravelGoal.objects.filter(
            user=self.request.user,
            status__in=['active', 'completed'],
        ).select_related('destination').prefetch_related('contributions')

    def create(self, request, *args, **kwargs):
        serializer = TravelGoalCreateSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        goal = serializer.save()
        # Trigger welcome alert immediately
        try:
            from alerts.engine import trigger_goal_created_alert
            trigger_goal_created_alert(goal)
            print(f"SUCCESS: Welcome alert triggered for {goal.destination.name}")
        except Exception as exc:
            import logging
            import traceback
            logging.getLogger(__name__).warning("Welcome alert failed: %s", exc)
            print(f"ALERT ERROR: {exc}")
            traceback.print_exc()
        return Response(
            TravelGoalSerializer(goal, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class TravelGoalDetailView(generics.RetrieveUpdateAPIView):
    """
    GET   /api/v1/goals/<id>/  - goal detail
    PATCH /api/v1/goals/<id>/  - update goal with smart recalculation
    """
    serializer_class = TravelGoalSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return TravelGoal.objects.filter(
            user=self.request.user
        ).select_related('destination').prefetch_related('contributions')

    def partial_update(self, request, *args, **kwargs):
        goal = self.get_object()

        # Update allowed fields
        allowed = ['target_date', 'save_frequency', 'status',
                   'cost_flights', 'cost_return', 'cost_accommodation',
                   'cost_meals', 'cost_activities', 'cost_shopping',
                   'cost_insurance', 'cost_visa', 'cost_pocket_money']

        for field in allowed:
            if field in request.data:
                value = request.data[field]
                # Convert target_date string to date object
                if field == 'target_date' and isinstance(value, str):
                    from datetime import datetime
                    value = datetime.strptime(value, '%Y-%m-%d').date()
                setattr(goal, field, value)

        # Recalculate using remaining balance (not total)
        # This means already-saved money is respected
        goal.recalculate_totals()
        goal.save()

        serializer = self.get_serializer(goal)
        return Response(serializer.data)


class ContributionCreateView(generics.CreateAPIView):
    """
    POST /api/v1/goals/<goal_id>/contributions/
    """
    serializer_class = ContributionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        goal = get_object_or_404(
            TravelGoal, pk=self.kwargs["goal_id"], user=self.request.user
        )
        contribution = serializer.save(user=self.request.user, goal=goal)

        # Recalculate goal totals
        goal.refresh_from_db()
        goal.recalculate_totals()
        goal.save()

        # Trigger milestone alerts
        try:
            from alerts.engine import check_milestone
            check_milestone(goal)
        except Exception as exc:
            import logging
            logging.getLogger(__name__).warning("Milestone check failed: %s", exc)

        # Send receipt email
        try:
            _send_contribution_receipt(contribution, goal)
        except Exception as exc:
            import logging
            logging.getLogger(__name__).warning("Receipt email failed: %s", exc)

        return contribution


def _send_contribution_receipt(contribution, goal):
    """Sends a contribution receipt email to the user."""
    from django.core.mail import send_mail
    from django.conf import settings as django_settings

    user = contribution.user
    dest = goal.destination.name
    saved = goal.amount_saved
    total = goal.total_goal_kes
    progress = int((saved / total) * 100) if total else 0
    remaining = max(0, total - saved)

    subject = f"Save to Travel — ksh {contribution.amount:,} saved for {dest}!"
    message = f"""
Hi {user.first_name or user.email},

Great news! Your saving contribution has been recorded successfully.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONTRIBUTION RECEIPT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Amount saved:   ksh {contribution.amount:,}
Payment method: {contribution.method}
Date:           {contribution.date}
Goal:           {dest}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SAVINGS PROGRESS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total saved:    ksh {saved:,}
Total goal:     ksh {total:,}
Progress:       {progress}%
Remaining:      ksh {remaining:,}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{"🎉 Congratulations! You have reached your goal!" if progress >= 100 else f"Keep going! You are {progress}% of the way to {dest}!"}

View your tracker:
http://localhost:5173/app/tracker

— Save to Travel Team
    """

    send_mail(
        subject=subject,
        message=message.strip(),
        from_email=django_settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=True,
    )

    def perform_create(self, serializer):
        goal_id = self.kwargs['goal_id']
        try:
            goal = TravelGoal.objects.get(
                pk=goal_id, user=self.request.user
            )
        except TravelGoal.DoesNotExist:
            from rest_framework.exceptions import NotFound
            raise NotFound('Goal not found.')

        serializer.save(
            user=self.request.user,
            goal=goal,
            date=serializer.validated_data.get('date') or date.today(),
        )
        goal.recalculate_totals()
        goal.save(update_fields=['per_period_target_kes', 'updated_at'])


class ContributionListView(generics.ListAPIView):
    """
    GET /api/v1/goals/contributions/
    """
    serializer_class = ContributionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = SavingsContribution.objects.filter(user=self.request.user)
        goal_id = self.request.query_params.get('goal')
        if goal_id:
            queryset = queryset.filter(goal_id=goal_id)
        return queryset.select_related('goal')





class SavingOptionsView(APIView):
    """
    POST /api/v1/goals/saving-options/
    Returns multiple AI-generated saving plans for user to choose from.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .ai_service import generate_saving_options
        from .serializers import AIPlannerInputSerializer

        serializer = AIPlannerInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            destination = Destination.objects.get(
                pk=data['destination_id'], is_active=True
            )
        except Destination.DoesNotExist:
            return Response(
                {'detail': 'Destination not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        result = generate_saving_options(
            destination=destination,
            travellers=data['travellers'],
            nights=data.get('nights', 5),
            travel_date=data['travel_date'],
            origin_city=data['origin_city'],
            opted_out_items=data.get('opted_out_items', []),
            cost_overrides=data.get('cost_overrides', {}),
        )

        return Response(result, status=status.HTTP_200_OK)





class MpesaSTKPushView(APIView):
    """
    POST /api/v1/goals/<goal_id>/mpesa/stk/
    Initiates M-Pesa STK Push for a saving contribution.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, goal_id):
        goal = get_object_or_404(
            TravelGoal, pk=goal_id, user=request.user
        )

        amount = request.data.get("amount")
        phone  = request.data.get("phone", "").strip()

        if not amount or not phone:
            return Response(
                {"detail": "amount and phone are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            amount = int(amount)
            if amount < 1:
                raise ValueError("Amount must be positive")
        except (ValueError, TypeError):
            return Response(
                {"detail": "Amount must be a positive number."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from .mpesa_service import stk_push
            result = stk_push(
                phone=phone,
                amount=amount,
                goal_id=goal.id,
                goal_name=goal.destination.name,
            )

            if result.get("ResponseCode") == "0":
                return Response({
                    "message":            "STK Push sent! Check your phone and enter your M-Pesa PIN.",
                    "checkout_request_id": result.get("CheckoutRequestID"),
                    "merchant_request_id": result.get("MerchantRequestID"),
                })
            else:
                return Response(
                    {"detail": result.get("ResponseDescription", "STK Push failed.")},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except Exception as exc:
            return Response(
                {"detail": f"M-Pesa error: {str(exc)}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class MpesaCallbackView(APIView):
    """
    POST /api/v1/goals/mpesa/callback/
    Receives M-Pesa payment confirmation and logs contribution.
    """
    permission_classes = []  # Public endpoint for Safaricom callback

    def post(self, request):
        import logging
        logger = logging.getLogger(__name__)

        try:
            body     = request.data
            callback = body.get("Body", {}).get("stkCallback", {})
            result   = callback.get("ResultCode")

            if result != 0:
                logger.warning("M-Pesa callback failed: %s", callback.get("ResultDesc"))
                return Response({"ResultCode": 0, "ResultDesc": "Accepted"})

            items = callback.get("CallbackMetadata", {}).get("Item", [])
            meta  = {i["Name"]: i.get("Value") for i in items}

            amount   = int(meta.get("Amount", 0))
            mpesa_code = meta.get("MpesaReceiptNumber", "")
            phone    = str(meta.get("PhoneNumber", ""))
            account  = callback.get("AccountReference", "")

            # Extract goal_id from AccountReference (format: Goal-{id})
            goal_id = None
            if account.startswith("Goal-"):
                try:
                    goal_id = int(account.split("-")[1])
                except (IndexError, ValueError):
                    pass

            if goal_id:
                try:
                    from django.utils import timezone
                    goal = TravelGoal.objects.get(pk=goal_id)
                    contribution = SavingsContribution.objects.create(
                        goal=goal,
                        user=goal.user,
                        amount=amount,
                        method="M-Pesa",
                        date=timezone.now().date(),
                        mpesa_code=mpesa_code,
                        notes=f"M-Pesa STK Push from {phone}",
                    )
                    goal.refresh_from_db()
                    goal.recalculate_totals()
                    goal.save()

                    # Send receipt
                    _send_contribution_receipt(contribution, goal)

                    # Check milestones
                    from alerts.engine import check_milestone
                    check_milestone(goal)

                    logger.info("M-Pesa contribution recorded: ksh %s for goal %s", amount, goal_id)
                except TravelGoal.DoesNotExist:
                    logger.error("Goal %s not found for M-Pesa callback", goal_id)

        except Exception as exc:
            logger.error("M-Pesa callback error: %s", exc)

        return Response({"ResultCode": 0, "ResultDesc": "Accepted"})

