with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'r', encoding='utf-8') as f:
    content = f.read()

old = '''    def test_log_contribution_increases_amount_saved(self):
        self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': 5000, 'method': 'mpesa',
            'date': str(date.today()),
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
        self.assertAlmostEqual(resp.data['progress_percent'], 50.0, delta=1.0)'''

new = '''    def test_log_contribution_increases_amount_saved(self):
        self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': 5000, 'method': 'mpesa',
            'date': str(date.today()),
        }, format='json')
        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')
        self.assertEqual(resp.data['amount_saved'], 5000)

    def test_multiple_contributions_sum_correctly(self):
        for amount in [3000, 5000, 2000]:
            self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
                'amount': amount, 'method': 'cash', 'date': str(date.today()),
            }, format='json')
        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')
        self.assertEqual(resp.data['amount_saved'], 10000)

    def test_progress_percent_updates_after_contribution(self):
        total = self.goal.total_goal_kes
        half = total // 2
        self.api.post(f'/api/v1/goals/{self.goal.id}/contributions/', {
            'amount': half, 'method': 'bank', 'date': str(date.today()),
        }, format='json')
        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')
        self.assertAlmostEqual(resp.data['progress_percent'], 50.0, delta=1.0)'''

if old in content:
    content = content.replace(old, new)
    with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'w', encoding='utf-8') as f:
        f.write(content)
    print("Fixed")
else:
    print("Pattern not found")
