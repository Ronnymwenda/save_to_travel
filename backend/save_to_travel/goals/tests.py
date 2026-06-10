"""
Goals — Test Suite
Tests AI planner endpoint, goal creation, contribution logging,
cost calculation, saving schedule, and recalculate_totals.
"""
from datetime import date, timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from destinations.models import Destination
from goals.models import TravelGoal, SavingsContribution
from goals.ai_service import calculate_cost_items, calculate_saving_schedule

User = get_user_model()


def make_user(email='g@test.com', city='Nairobi'):
    return User.objects.create_user(email=email, username=email.split('@')[0], password='pass', home_city=city)


def make_destination():
    return Destination.objects.create(
        name='Zanzibar', country='Tanzania', trip_type='beach',
        est_flights_kes=18000, est_return_kes=18000,
        est_accom_per_night_kes=4500, est_meals_per_day_kes=1500,
        est_activities_total_kes=16000, est_visa_kes=5000,
        best_season='Jun-Oct', is_active=True, is_international=True,
        best_months_detail=[{'month': 'Jun-Jul', 'label': 'Best price', 'type': 'best_price'}],
    )


def make_goal(user, dest, **overrides):
    defaults = dict(
        destination=dest, travellers=2, nights=5,
        target_date=date.today() + timedelta(days=365),
        origin_city='Nairobi', save_frequency='monthly',
        cost_flights=36000, cost_return=36000, cost_accommodation=45000,
        cost_meals=15000, cost_activities=16000, cost_shopping=10000,
        cost_insurance=6000, cost_visa=10000, cost_pocket_money=6000,
    )
    return TravelGoal.objects.create(user=user, **{**defaults, **overrides})


class CostCalculationTest(TestCase):
    def setUp(self):
        self.dest = make_destination()

    def test_per_person_costs_multiplied_by_travellers(self):
        costs = calculate_cost_items(self.dest, travellers=2, nights=5, origin_city='Nairobi', opted_out_items=[], cost_overrides={})
        self.assertEqual(costs['cost_flights'], 36000)
        self.assertEqual(costs['cost_return'], 36000)
        self.assertEqual(costs['cost_visa'], 10000)

    def test_per_night_costs_multiplied_correctly(self):
        costs = calculate_cost_items(self.dest, travellers=2, nights=5, origin_city='Nairobi', opted_out_items=[], cost_overrides={})
        self.assertEqual(costs['cost_accommodation'], 45000)
        self.assertEqual(costs['cost_meals'], 15000)

    def test_opted_out_items_zeroed(self):
        costs = calculate_cost_items(self.dest, travellers=1, nights=5, origin_city='Nairobi',
                                      opted_out_items=['cost_insurance', 'cost_visa'], cost_overrides={})
        self.assertEqual(costs['cost_insurance'], 0)
        self.assertEqual(costs['cost_visa'], 0)

    def test_cost_override_applied(self):
        costs = calculate_cost_items(self.dest, travellers=1, nights=5, origin_city='Nairobi',
                                      opted_out_items=[], cost_overrides={'cost_flights': 99999})
        self.assertEqual(costs['cost_flights'], 99999)


class SavingScheduleTest(TestCase):
    def test_daily_target_calculated(self):
        future = date.today() + timedelta(days=100)
        schedule = calculate_saving_schedule(total_kes=100000, target_date=future, save_frequency='daily')
        self.assertEqual(schedule['daily_target'], 1000)
        self.assertEqual(schedule['per_period_target'], 1000)

    def test_monthly_target_calculated(self):
        future = date.today() + timedelta(days=360)
        schedule = calculate_saving_schedule(total_kes=180000, target_date=future, save_frequency='monthly')
        self.assertEqual(schedule['per_period_target'], 15000)

    def test_saved_so_far_reduces_target(self):
        future = date.today() + timedelta(days=100)
        s1 = calculate_saving_schedule(100000, future, 'daily', saved_so_far=0)
        s2 = calculate_saving_schedule(100000, future, 'daily', saved_so_far=50000)
        self.assertLess(s2['daily_target'], s1['daily_target'])


class AIPlannerEndpointTest(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.user = make_user()
        self.api.force_authenticate(user=self.user)
        self.dest = make_destination()

    def test_generate_plan_returns_cost_breakdown(self):
        resp = self.api.post('/api/v1/goals/ai-plan/', {
            'destination_id': self.dest.id,
            'travellers': 2,
            'travel_date': str(date.today() + timedelta(days=365)),
            'save_frequency': 'monthly',
            'origin_city': 'Nairobi',
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('cost_breakdown', resp.data)
        self.assertIn('total_kes', resp.data)
        self.assertIn('schedule', resp.data)
        self.assertGreater(resp.data['total_kes'], 0)

    def test_generate_plan_without_api_key_uses_fallback(self):
        resp = self.api.post('/api/v1/goals/ai-plan/', {
            'destination_id': self.dest.id,
            'travellers': 1,
            'travel_date': str(date.today() + timedelta(days=180)),
            'save_frequency': 'daily',
            'origin_city': 'Meru',
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('schedule', resp.data)

    def test_invalid_destination_returns_404(self):
        resp = self.api.post('/api/v1/goals/ai-plan/', {
            'destination_id': 99999, 'travellers': 1,
            'travel_date': str(date.today() + timedelta(days=180)),
            'save_frequency': 'monthly', 'origin_city': 'Nairobi',
        }, format='json')
        self.assertEqual(resp.status_code, 404)

    def test_past_travel_date_returns_400(self):
        resp = self.api.post('/api/v1/goals/ai-plan/', {
            'destination_id': self.dest.id, 'travellers': 1,
            'travel_date': str(date.today() - timedelta(days=1)),
            'save_frequency': 'monthly', 'origin_city': 'Nairobi',
        }, format='json')
        self.assertEqual(resp.status_code, 400)


class GoalCRUDTest(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.user = make_user()
        self.api.force_authenticate(user=self.user)
        self.dest = make_destination()

    def _create_goal_payload(self, **overrides):
        return {
            'destination': self.dest.id, 'travellers': 2, 'nights': 5,
            'target_date': str(date.today() + timedelta(days=365)),
            'origin_city': 'Nairobi', 'save_frequency': 'monthly',
            'cost_flights': 36000, 'cost_return': 36000, 'cost_accommodation': 45000,
            'cost_meals': 15000, 'cost_activities': 16000, 'cost_shopping': 10000,
            'cost_insurance': 6000, 'cost_visa': 10000, 'cost_pocket_money': 6000,
            **overrides,
        }

    def test_create_goal_returns_201(self):
        resp = self.api.post('/api/v1/goals/', self._create_goal_payload(), format='json')
        self.assertEqual(resp.status_code, 201)

    def test_created_goal_total_is_sum_of_costs(self):
        resp = self.api.post('/api/v1/goals/', self._create_goal_payload(), format='json')
        self.assertEqual(resp.status_code, 201)
        expected_total = 36000 + 36000 + 45000 + 15000 + 16000 + 10000 + 6000 + 10000 + 6000
        self.assertEqual(resp.data['total_goal_kes'], expected_total)

    def test_goal_belongs_to_requesting_user(self):
        self.api.post('/api/v1/goals/', self._create_goal_payload(), format='json')
        goal = TravelGoal.objects.last()
        self.assertEqual(goal.user, self.user)

    def test_users_only_see_their_own_goals(self):
        other_user = make_user(email='other@test.com')
        other_api = APIClient()
        other_api.force_authenticate(user=other_user)
        other_api.post('/api/v1/goals/', self._create_goal_payload(), format='json')
        resp = self.api.get('/api/v1/goals/')
        results = resp.data.get('results', resp.data)
        self.assertEqual(len(results), 0)


class ContributionTest(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.user = make_user()
        self.api.force_authenticate(user=self.user)
        self.dest = make_destination()
        self.goal = make_goal(self.user, self.dest)

    def test_log_contribution_increases_amount_saved(self):
        self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': 5000, 'method': 'mpesa', 'date': str(date.today()),
        }, format='json')
        self.goal.refresh_from_db()
        self.assertEqual(self.goal.amount_saved, 5000)

    def test_multiple_contributions_sum_correctly(self):
        for amount in [3000, 5000, 2000]:
            self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
                'amount': amount, 'method': 'cash', 'date': str(date.today()),
            }, format='json')
        self.goal.refresh_from_db()
        self.assertEqual(self.goal.amount_saved, 10000)

    def test_progress_percent_updates_after_contribution(self):
        total = self.goal.total_goal_kes
        half = total // 2
        self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': half, 'method': 'bank', 'date': str(date.today()),
        }, format='json')
        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')
        self.assertAlmostEqual(resp.data['progress_percent'], 50.0, delta=1.0)

    def test_zero_amount_contribution_rejected(self):
        resp = self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': 0, 'method': 'mpesa', 'date': str(date.today()),
        }, format='json')
        self.assertEqual(resp.status_code, 400)


class GoalModelTest(TestCase):
    def setUp(self):
        self.user = make_user()
        self.dest = make_destination()

    def test_recalculate_totals_sums_all_cost_fields(self):
        goal = make_goal(self.user, self.dest)
        expected = 36000+36000+45000+15000+16000+10000+6000+10000+6000
        self.assertEqual(goal.total_goal_kes, expected)

    def test_amount_remaining_correct_after_contribution(self):
        goal = make_goal(self.user, self.dest)
        SavingsContribution.objects.create(
            goal=goal, user=self.user, amount=20000,
            method='mpesa', date=date.today(),
        )
        goal = TravelGoal.objects.get(pk=goal.pk)
        self.assertEqual(goal.amount_remaining, goal.total_goal_kes - 20000)

    def test_progress_percent_zero_when_nothing_saved(self):
        goal = make_goal(self.user, self.dest)
        self.assertEqual(goal.progress_percent, 0.0)

    def test_recalculate_sets_per_period_target(self):
        goal = make_goal(self.user, self.dest, save_frequency='monthly')
        self.assertGreater(goal.per_period_target_kes, 0)
