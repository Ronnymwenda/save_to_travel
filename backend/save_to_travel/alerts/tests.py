"""
Alerts — Test Suite
Tests the alert engine logic (milestone, pace, reminder) and the API endpoints.
"""
from datetime import date, timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from destinations.models import Destination
from goals.models import TravelGoal, SavingsContribution
from alerts.models import Alert
from alerts.engine import check_milestone_alerts, check_pace_warning, run_all_checks_for_goal

User = get_user_model()


def make_user(email='a@test.com'):
    return User.objects.create_user(email=email, username=email.split('@')[0], password='pass', home_city='Nairobi')


def make_dest():
    return Destination.objects.create(
        name='Mombasa', country='Kenya', trip_type='beach',
        est_flights_kes=8000, est_return_kes=8000,
        est_accom_per_night_kes=3500, est_meals_per_day_kes=1200,
        est_activities_total_kes=12000, is_active=True,
    )


def make_goal(user, dest, progress_pct=0, days_ahead=365, frequency='monthly'):
    goal = TravelGoal.objects.create(
        user=user, destination=dest,
        travellers=1, nights=5,
        target_date=date.today() + timedelta(days=days_ahead),
        origin_city='Nairobi', save_frequency=frequency,
        cost_flights=20000, cost_return=20000, cost_accommodation=30000,
        cost_meals=10000, cost_activities=10000, cost_shopping=5000,
        cost_insurance=3000, cost_visa=0, cost_pocket_money=2000,
    )
    if progress_pct > 0:
        amount = int(goal.total_goal_kes * progress_pct / 100)
        SavingsContribution.objects.create(
            goal=goal, user=user, amount=amount,
            method='mpesa', date=date.today() - timedelta(days=30),
        )
    return goal


class MilestoneAlertTest(TestCase):
    def setUp(self):
        self.user = make_user()
        self.dest = make_dest()

    def test_25_percent_milestone_fires(self):
        goal = make_goal(self.user, self.dest, progress_pct=25)
        check_milestone_alerts(goal)
        self.assertTrue(Alert.objects.filter(user=self.user, alert_type='milestone_25').exists())

    def test_50_percent_milestone_fires(self):
        goal = make_goal(self.user, self.dest, progress_pct=50)
        check_milestone_alerts(goal)
        self.assertTrue(Alert.objects.filter(user=self.user, alert_type='milestone_50').exists())

    def test_milestone_not_fired_below_threshold(self):
        goal = make_goal(self.user, self.dest, progress_pct=10)
        check_milestone_alerts(goal)
        self.assertFalse(Alert.objects.filter(user=self.user).exists())

    def test_milestone_not_duplicated(self):
        goal = make_goal(self.user, self.dest, progress_pct=26)
        check_milestone_alerts(goal)
        check_milestone_alerts(goal)
        count = Alert.objects.filter(user=self.user, alert_type='milestone_25').count()
        self.assertEqual(count, 1)

    def test_all_lower_milestones_fire_at_76_percent(self):
        goal = make_goal(self.user, self.dest, progress_pct=76)
        check_milestone_alerts(goal)
        for atype in ['milestone_25', 'milestone_50', 'milestone_75']:
            self.assertTrue(Alert.objects.filter(user=self.user, alert_type=atype).exists(), f'{atype} not fired')


class PaceWarningTest(TestCase):
    def setUp(self):
        self.user = make_user(email='pace@test.com')
        self.dest = make_dest()

    def test_pace_warning_fires_when_significantly_behind(self):
        goal = TravelGoal.objects.create(
            user=self.user, destination=self.dest,
            travellers=1, nights=5,
            target_date=date.today() + timedelta(days=300),
            origin_city='Nairobi', save_frequency='monthly',
            cost_flights=20000, cost_return=20000, cost_accommodation=30000,
            cost_meals=10000, cost_activities=10000, cost_shopping=5000,
            cost_insurance=3000, cost_visa=0, cost_pocket_money=2000,
        )
        TravelGoal.objects.filter(pk=goal.pk).update(
            created_at=goal.created_at - timedelta(days=60)
        )
        goal.refresh_from_db()
        check_pace_warning(goal)
        self.assertTrue(Alert.objects.filter(user=self.user, alert_type='pace_warning').exists())

    def test_pace_warning_not_fired_in_first_week(self):
        goal = make_goal(self.user, self.dest, progress_pct=0, days_ahead=365)
        check_pace_warning(goal)
        self.assertFalse(Alert.objects.filter(user=self.user, alert_type='pace_warning').exists())


class RunAllChecksTest(TestCase):
    def test_run_all_checks_does_not_raise(self):
        user = make_user(email='all@test.com')
        dest = make_dest()
        goal = make_goal(user, dest, progress_pct=50)
        run_all_checks_for_goal(goal)

    def test_run_all_checks_skips_non_active_goals(self):
        user = make_user(email='skip@test.com')
        dest = make_dest()
        goal = make_goal(user, dest, progress_pct=50)
        goal.status = 'paused'
        goal.save()
        run_all_checks_for_goal(goal)
        self.assertFalse(Alert.objects.filter(user=user).exists())


class AlertAPITest(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.user = make_user(email='api@test.com')
        self.api.force_authenticate(user=self.user)
        dest = make_dest()
        goal = make_goal(self.user, dest)
        Alert.objects.create(
            user=self.user, goal=goal, alert_type='milestone_25',
            title='Test alert', message='You hit 25%!', is_read=False,
        )

    def test_list_alerts_returns_users_alerts(self):
        resp = self.api.get('/api/v1/alerts/')
        self.assertEqual(resp.status_code, 200)
        results = resp.data.get('results', resp.data)
        self.assertEqual(len(results), 1)

    def test_unread_only_filter(self):
        resp = self.api.get('/api/v1/alerts/', {'unread_only': 'true'})
        results = resp.data.get('results', resp.data)
        self.assertEqual(len(results), 1)

    def test_mark_single_alert_read(self):
        alert = Alert.objects.get(user=self.user)
        resp = self.api.patch(f'/api/v1/alerts/{alert.id}/read/', {}, format='json')
        self.assertEqual(resp.status_code, 200)
        alert.refresh_from_db()
        self.assertTrue(alert.is_read)

    def test_mark_all_read(self):
        goal = TravelGoal.objects.filter(user=self.user).first()
        Alert.objects.create(user=self.user, goal=goal, alert_type='pace_warning',
                             title='Behind', message='You are behind.', is_read=False)
        resp = self.api.post('/api/v1/alerts/mark-all-read/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(Alert.objects.filter(user=self.user, is_read=False).count(), 0)

    def test_other_users_alerts_not_visible(self):
        other = make_user(email='other@test.com')
        other_api = APIClient()
        other_api.force_authenticate(user=other)
        resp = other_api.get('/api/v1/alerts/')
        results = resp.data.get('results', resp.data)
        self.assertEqual(len(results), 0)
