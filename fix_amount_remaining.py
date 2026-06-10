with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'r', encoding='utf-8') as f:
    content = f.read()

old = '''    def test_amount_remaining_correct_after_contribution(self):
        goal = make_goal(self.user, self.dest)
        SavingsContribution.objects.create(
            goal=goal, user=self.user, amount=20000,
            method='mpesa', date=date.today(),
        )
        self.assertEqual(goal.amount_remaining, goal.total_goal_kes - 20000)'''

new = '''    def test_amount_remaining_correct_after_contribution(self):
        goal = make_goal(self.user, self.dest)
        SavingsContribution.objects.create(
            goal=goal, user=self.user, amount=20000,
            method='mpesa', date=date.today(),
        )
        goal = TravelGoal.objects.get(pk=goal.pk)
        self.assertEqual(goal.amount_remaining, goal.total_goal_kes - 20000)'''

if old in content:
    content = content.replace(old, new)
    with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'w', encoding='utf-8') as f:
        f.write(content)
    print("Fixed")
else:
    print("Pattern not found")
