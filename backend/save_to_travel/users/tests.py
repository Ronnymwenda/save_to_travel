"""
Users — Test Suite
Tests registration, login, profile retrieval, and profile update.
"""
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


def make_user(email='test@test.com', city='Nairobi', **kw):
    return User.objects.create_user(
        email=email, username=email.split('@')[0],
        password='TestPass123!', home_city=city, **kw
    )


class UserRegistrationTest(TestCase):
    URL = '/api/v1/auth/register/'

    def _payload(self, **overrides):
        return {
            'email': 'amina@test.com', 'username': 'amina_test',
            'first_name': 'Amina', 'last_name': 'Wanjiru',
            'home_city': 'Meru', 'password': 'StrongPass123!',
            'password_confirm': 'StrongPass123!',
            **overrides,
        }

    def test_registration_returns_201_with_tokens(self):
        resp = self.client.post(self.URL, self._payload(), content_type='application/json')
        self.assertEqual(resp.status_code, 201)
        self.assertIn('tokens', resp.json())
        self.assertIn('access', resp.json()['tokens'])

    def test_home_city_persisted(self):
        self.client.post(self.URL, self._payload(), content_type='application/json')
        self.assertEqual(User.objects.get(email='amina@test.com').home_city, 'Meru')

    def test_mismatched_passwords_returns_400(self):
        resp = self.client.post(self.URL, self._payload(password_confirm='wrong'), content_type='application/json')
        self.assertEqual(resp.status_code, 400)

    def test_duplicate_email_returns_400(self):
        self.client.post(self.URL, self._payload(), content_type='application/json')
        resp = self.client.post(self.URL, self._payload(), content_type='application/json')
        self.assertEqual(resp.status_code, 400)


class UserLoginTest(TestCase):
    def setUp(self):
        make_user()

    def test_valid_login_returns_tokens(self):
        resp = self.client.post('/api/v1/auth/login/', {'email': 'test@test.com', 'password': 'TestPass123!'}, content_type='application/json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('access', resp.json())

    def test_wrong_password_returns_401(self):
        resp = self.client.post('/api/v1/auth/login/', {'email': 'test@test.com', 'password': 'wrong'}, content_type='application/json')
        self.assertEqual(resp.status_code, 401)


class UserProfileTest(TestCase):
    def setUp(self):
        self.api = APIClient()
        self.user = make_user(city='Kisumu')
        self.api.force_authenticate(user=self.user)

    def test_get_profile(self):
        resp = self.api.get('/api/v1/auth/profile/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['home_city'], 'Kisumu')

    def test_patch_home_city(self):
        resp = self.api.patch('/api/v1/auth/profile/', {'home_city': 'Mombasa'}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.home_city, 'Mombasa')

    def test_unauthenticated_returns_401(self):
        self.api.force_authenticate(user=None)
        resp = self.api.get('/api/v1/auth/profile/')
        self.assertEqual(resp.status_code, 401)
