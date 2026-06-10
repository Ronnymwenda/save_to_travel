with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\alerts\engine.py', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Add timezone import
old1 = 'import logging\nfrom datetime import date, timedelta'
new1 = 'import logging\nfrom datetime import date, timedelta\nfrom django.utils import timezone'

# Fix 2: Fix pace warning recent check
old2 = '        recent_warning = Alert.objects.filter(\n            user=goal.user,\n            goal=goal,\n            alert_type="pace_warning",\n            created_at__gte=today - timedelta(days=7),\n        ).exists()'
new2 = '        recent_warning = Alert.objects.filter(\n            user=goal.user,\n            goal=goal,\n            alert_type="pace_warning",\n            created_at__gte=timezone.now() - timedelta(days=7),\n        ).exists()'

# Fix 3: Fix reminder dedup check
old3 = '    existing = Alert.objects.filter(\n        user=goal.user,\n        goal=goal,\n        alert_type=f"{frequency}_reminder",\n        created_at__date=today,\n    ).exists()'
new3 = '    existing = Alert.objects.filter(\n        user=goal.user,\n        goal=goal,\n        alert_type=f"{frequency}_reminder",\n        created_at__date=timezone.now().date(),\n    ).exists()'

count = 0
for old, new in [(old1, new1), (old2, new2), (old3, new3)]:
    if old in content:
        content = content.replace(old, new)
        count += 1

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\alerts\engine.py', 'w', encoding='utf-8') as f:
    f.write(content)

print(f"Fixed {count}/3 timezone warnings in engine.py")
