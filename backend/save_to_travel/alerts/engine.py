"""
Alerts Engine - Module 4
Generates smart AI-powered alerts and sends them via email.
"""
import logging
from django.utils import timezone
from datetime import timedelta

logger = logging.getLogger(__name__)


def send_alert_email(user, title, message, goal):
    """Sends alert notification to user email."""
    try:
        from django.core.mail import send_mail
        from django.conf import settings

        dest = goal.destination.name
        saved = goal.amount_saved
        total = goal.total_goal_kes
        progress = int((saved / total) * 100) if total else 0

        email_body = f"""
Hi {user.first_name or user.email},

{message}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
YOUR SAVINGS PROGRESS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Destination:  {dest}
Saved so far: ksh {saved:,}
Total goal:   ksh {total:,}
Progress:     {progress}%
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Keep saving and your dream trip to {dest} will become reality!

Login to track your progress:
http://localhost:5173/app/tracker

— Save to Travel Team
        """

        send_mail(
            subject=f"Save to Travel — {title}",
            message=email_body.strip(),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
        logger.info("Alert email sent to %s for %s", user.email, title)
    except Exception as exc:
        logger.warning("Alert email failed for %s: %s", user.email, exc)


def generate_alert_message(alert_type: str, goal, extra: dict = {}) -> tuple:
    """
    Uses OpenAI to generate a warm personal alert message.
    Returns (title, message) tuple.
    """
    try:
        from django.conf import settings
        from openai import OpenAI

        if not settings.OPENAI_API_KEY:
            raise ValueError("No OpenAI key")

        client = OpenAI(api_key=settings.OPENAI_API_KEY)

        dest = goal.destination
        saved = goal.amount_saved
        total = goal.total_goal_kes
        progress = int((saved / total) * 100) if total else 0
        per_period = goal.per_period_target_kes
        frequency = goal.save_frequency
        days_left = (goal.target_date - timezone.now().date()).days if goal.target_date else 0

        prompts = {
            "goal_created": (
                f"Write a warm exciting 2-sentence notification for a traveller "
                f"who just created a saving goal for {dest.name}, {dest.country}. "
                f"They will save ksh {per_period:,} {frequency} for {days_left} days. "
                f"Mention one exciting thing about {dest.name}. "
                f"Start with an emoji. Max 40 words."
            ),
            "reminder": (
                f"Write a friendly saving reminder for someone saving for {dest.name}. "
                f"They have saved ksh {saved:,} ({progress}% of ksh {total:,}). "
                f"They need to save ksh {per_period:,} {frequency}. "
                f"Start with a clock emoji. Max 35 words."
            ),
            "milestone_25": (
                f"Write an encouraging message for someone who hit 25% "
                f"of their {dest.name} saving goal (kes {saved:,} of ksh {total:,}). "
                f"Start with celebration emoji. Max 35 words."
            ),
            "milestone_50": (
                f"Write an exciting halfway message for someone saving for {dest.name}. "
                f"They saved ksh {saved:,} halfway to ksh {total:,}. "
                f"Start with rocket emoji. Max 35 words."
            ),
            "milestone_75": (
                f"Write exciting message for someone 75% done saving for "
                f"{dest.name}. ksh {saved:,} of ksh {total:,} saved. "
                f"Start with star emoji. Max 35 words."
            ),
            "almost_there": (
                f"Write urgent exciting message for someone 95% done saving for "
                f"{dest.name}. Only ksh {extra.get('remaining', 0):,} left! "
                f"Start with plane emoji. Max 35 words."
            ),
            "goal_complete": (
                f"Write congratulations for someone who completed their "
                f"{dest.name} saving goal of ksh {total:,}! "
                f"Tell them to book. Best time: {dest.best_season}. "
                f"Start with trophy emoji. Max 40 words."
            ),
            "pace_warning": (
                f"Write gentle urgent reminder for someone behind on their "
                f"{dest.name} saving goal. Need ksh {per_period:,} {frequency}. "
                f"{days_left} days left. Start with warning emoji. Max 35 words."
            ),
            "deadline_30": (
                f"Write exciting message that {dest.name} trip is 30 days away! "
                f"Saved ksh {saved:,}. Tell them to plan. "
                f"Start with calendar emoji. Max 35 words."
            ),
            "deadline_7": (
                f"Write very exciting message that {dest.name} trip is 7 days away! "
                f"Saved ksh {saved:,}. Tell them to pack! "
                f"Start with plane emoji. Max 35 words."
            ),
        }

        titles = {
            "goal_created":  f"🎯 Goal Created — {dest.name}",
            "reminder":      f"⏰ Saving Reminder — {dest.name}",
            "milestone_25":  f"🎉 25% Milestone — {dest.name}",
            "milestone_50":  f"🚀 Halfway There — {dest.name}",
            "milestone_75":  f"⭐ 75% Milestone — {dest.name}",
            "almost_there":  f"✈️ Almost There — {dest.name}",
            "goal_complete": f"🏆 Goal Complete — {dest.name}",
            "pace_warning":  f"⚠️ Behind on Savings — {dest.name}",
            "deadline_30":   f"📅 30 Days to Go — {dest.name}",
            "deadline_7":    f"✈️ 7 Days to Go — {dest.name}",
        }

        prompt = prompts.get(alert_type)
        title  = titles.get(alert_type, f"📢 {dest.name} Update")

        if not prompt:
            raise ValueError(f"Unknown alert type: {alert_type}")

        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=80,
            temperature=0.85,
        )
        message = response.choices[0].message.content.strip()
        return title, message

    except Exception as exc:
        logger.warning("OpenAI alert message failed: %s", exc)
        return _fallback_message(alert_type, goal, extra)


def _fallback_message(alert_type: str, goal, extra: dict = {}) -> tuple:
    dest      = goal.destination.name
    saved     = goal.amount_saved
    total     = goal.total_goal_kes
    progress  = int((saved / total) * 100) if total else 0
    per_period = goal.per_period_target_kes
    frequency = goal.save_frequency

    data = {
        "goal_created":  (f"🎯 Goal Created — {dest}",    f"You are saving for {dest}! Save ksh {per_period:,} {frequency} and your dream trip becomes reality!"),
        "reminder":      (f"⏰ Saving Reminder — {dest}",  f"Your {dest} goal needs ksh {per_period:,} this period. You have saved {progress}% so far — keep going!"),
        "milestone_25":  (f"🎉 25% Milestone — {dest}",   f"Great start! You have saved 25% of your {dest} goal — ksh {saved:,} down!"),
        "milestone_50":  (f"🚀 Halfway There — {dest}",   f"Halfway there! You have saved 50% toward {dest}. ksh {saved:,} saved!"),
        "milestone_75":  (f"⭐ 75% Milestone — {dest}",   f"So close! 75% of your {dest} goal is done. ksh {saved:,} of ksh {total:,} saved!"),
        "almost_there":  (f"✈️ Almost There — {dest}",    f"Almost there! Just ksh {extra.get('remaining', 0):,} more and your {dest} trip is fully funded!"),
        "goal_complete": (f"🏆 Goal Complete — {dest}",   f"Congratulations! Your {dest} saving goal is complete! Time to book your trip!"),
        "pace_warning":  (f"⚠️ Behind on Savings — {dest}", f"You are behind on your {dest} goal. Try to save ksh {per_period:,} this {frequency} to stay on track."),
        "deadline_30":   (f"📅 30 Days to Go — {dest}",   f"30 days to go! Your {dest} trip is coming up. You have saved ksh {saved:,} so far."),
        "deadline_7":    (f"✈️ 7 Days to Go — {dest}",    f"7 days to go! Time to pack for {dest}! You saved ksh {saved:,} for this trip."),
    }
    return data.get(alert_type, (f"📢 {dest} Update", f"Update on your {dest} saving goal."))


def create_alert(goal, alert_type, extra={}):
    """Creates an AI-generated alert and sends email notification."""
    from alerts.models import Alert

    recent = Alert.objects.filter(
        user=goal.user,
        goal=goal,
        alert_type=alert_type,
        created_at__gte=timezone.now() - timedelta(hours=24),
    ).exists()

    if not recent:
        title, message = generate_alert_message(alert_type, goal, extra)

        # Save to database
        Alert.objects.create(
            user=goal.user,
            goal=goal,
            alert_type=alert_type,
            title=title,
            message=message,
            delivery_channel="in_app",
        )

        # Send email notification
        send_alert_email(goal.user, title, message, goal)

        logger.info("Alert created and emailed: %s for %s", alert_type, goal.user.email)
        return True
    return False


def trigger_goal_created_alert(goal):
    """Called immediately when user accepts a saving plan."""
    create_alert(goal, "goal_created")


def check_milestone(goal):
    """Fires when user hits 25%, 50%, 75%, 95% or 100%."""
    if not goal.total_goal_kes:
        return

    progress  = (goal.amount_saved / goal.total_goal_kes) * 100
    remaining = goal.total_goal_kes - goal.amount_saved

    if progress >= 100:
        create_alert(goal, "goal_complete")
    elif progress >= 95:
        create_alert(goal, "almost_there", extra={"remaining": remaining})
    elif progress >= 75:
        create_alert(goal, "milestone_75")
    elif progress >= 50:
        create_alert(goal, "milestone_50")
    elif progress >= 25:
        create_alert(goal, "milestone_25")


def check_pace(goal):
    """Fires when user is behind saving pace."""
    if not goal.per_period_target_kes or not goal.target_date:
        return

    days_remaining = (goal.target_date - timezone.now().date()).days
    if days_remaining <= 0:
        return

    days_elapsed = max((timezone.now().date() - goal.created_at.date()).days, 1)
    remaining    = max(0, goal.total_goal_kes - goal.amount_saved)
    daily_needed = remaining / days_remaining
    daily_actual = goal.amount_saved / days_elapsed

    if daily_actual < daily_needed * 0.7:
        create_alert(goal, "pace_warning")


def check_reminder(goal):
    """Fires a periodic saving reminder."""
    if not goal.per_period_target_kes:
        return

    last_contribution = goal.contributions.order_by("-date").first()
    if last_contribution:
        days_since = (timezone.now().date() - last_contribution.date).days
        if days_since < 7:
            return

    create_alert(goal, "reminder")


def check_deadline(goal):
    """Fires when trip date is approaching."""
    if not goal.target_date:
        return

    days_remaining = (goal.target_date - timezone.now().date()).days

    if days_remaining == 30:
        create_alert(goal, "deadline_30")
    elif days_remaining == 7:
        create_alert(goal, "deadline_7")


def run_alert_engine(user=None):
    """Main alert engine. Runs all checks for active goals."""
    from goals.models import TravelGoal

    queryset = TravelGoal.objects.filter(
        status="active"
    ).select_related("user", "destination").prefetch_related("contributions")

    if user:
        queryset = queryset.filter(user=user)

    for goal in queryset:
        try:
            check_milestone(goal)
            check_pace(goal)
            check_reminder(goal)
            check_deadline(goal)
        except Exception as exc:
            logger.error("Alert engine error for goal %s: %s", goal.id, exc)

    logger.info("Alert engine completed for %d goals", queryset.count())
