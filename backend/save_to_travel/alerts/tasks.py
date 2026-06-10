"""
Alerts — Celery Tasks (Module 4 background engine)
These run on the Celery beat schedule defined in settings.py.
"""
import logging
logger = logging.getLogger(__name__)


def check_all_alerts():
    """
    Daily task: runs all alert checks for every active goal across all users.
    Registered as a Celery task when Celery is available.
    """
    from goals.models import TravelGoal
    from .engine import run_all_checks_for_goal

    active_goals = TravelGoal.objects.filter(status="active").select_related(
        "user", "destination"
    ).prefetch_related("contributions")

    checked = 0
    for goal in active_goals:
        run_all_checks_for_goal(goal)
        checked += 1

    logger.info("Alert check complete: %d goals processed", checked)
    return {"goals_checked": checked}