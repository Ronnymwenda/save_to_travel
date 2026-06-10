# Fix 1: goals/tests.py - contribution tests
with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'r', encoding='utf-8') as f:
    content = f.read()

old1 = "        self.goal.refresh_from_db()\n        self.assertEqual(self.goal.amount_saved, 5000)"
new1 = "        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')\n        self.assertEqual(resp.data['amount_saved'], 5000)"

old2 = "        self.goal.refresh_from_db()\n        self.assertEqual(self.goal.amount_saved, 10000)"
new2 = "        resp = self.api.get(f'/api/v1/goals/{self.goal.id}/')\n        self.assertEqual(resp.data['amount_saved'], 10000)"

old3 = "        self.assertAlmostEqual(resp.data['progress_percent'], 50.0, delta=1.0)"
new3 = "        self.assertAlmostEqual(float(resp.data['progress_percent']), 50.0, delta=1.0)"

fixes = [(old1, new1), (old2, new2), (old3, new3)]
count = 0
for old, new in fixes:
    if old in content:
        content = content.replace(old, new)
        count += 1

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\tests.py', 'w', encoding='utf-8') as f:
    f.write(content)
print(f"goals/tests.py: {count}/3 fixes applied")

# Fix 2: goals/serializers.py - add goal to read_only_fields
with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\serializers.py', 'r', encoding='utf-8') as f:
    content = f.read()

old = 'read_only_fields = ["id", "created_at"]'
new = 'read_only_fields = ["id", "goal", "created_at"]'

if old in content:
    content = content.replace(old, new)
    with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\serializers.py', 'w', encoding='utf-8') as f:
        f.write(content)
    print("goals/serializers.py: Fixed")
else:
    print("goals/serializers.py: Pattern not found")
