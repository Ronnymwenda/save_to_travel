import re

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\models.py', 'r') as f:
    content = f.read()

old = '''    def recalculate_totals(self):
        """
        Sums all active cost items and recalculates the per-period target.
        Called automatically on save and whenever the AI planner updates a goal.
        """
        from datetime import date
        from math import ceil

        cost_fields = [
            "cost_flights", "cost_return", "cost_accommodation",
            "cost_meals", "cost_activities", "cost_shopping",
            "cost_insurance", "cost_visa", "cost_pocket_money",
        ]
        self.total_goal_kes = sum(getattr(self, f) for f in cost_fields)

        today = date.today()
        if self.target_date > today:
            days_remaining = (self.target_date - today).days
            if self.save_frequency == "daily":
                self.per_period_target_kes = ceil(self.amount_remaining / max(days_remaining, 1))
            elif self.save_frequency == "weekly":
                weeks = max(days_remaining // 7, 1)
                self.per_period_target_kes = ceil(self.amount_remaining / weeks)
            else:  # monthly
                months = max(days_remaining // 30, 1)
                self.per_period_target_kes = ceil(self.amount_remaining / months)'''

new = '''    def recalculate_totals(self):
        """
        Sums all active cost items and recalculates the per-period target.
        Safe to call during the initial save() before the object has a pk —
        uses total_goal_kes instead of amount_remaining in that case.
        """
        from datetime import date
        from math import ceil

        cost_fields = [
            "cost_flights", "cost_return", "cost_accommodation",
            "cost_meals", "cost_activities", "cost_shopping",
            "cost_insurance", "cost_visa", "cost_pocket_money",
        ]
        self.total_goal_kes = sum(getattr(self, f) for f in cost_fields)

        today = date.today()
        if self.target_date > today:
            days_remaining = (self.target_date - today).days
            # Guard against DB query before pk is assigned (first save).
            if self.pk:
                remaining = self.amount_remaining
            else:
                remaining = self.total_goal_kes

            if self.save_frequency == "daily":
                self.per_period_target_kes = ceil(remaining / max(days_remaining, 1))
            elif self.save_frequency == "weekly":
                weeks = max(days_remaining // 7, 1)
                self.per_period_target_kes = ceil(remaining / weeks)
            else:  # monthly
                months = max(days_remaining // 30, 1)
                self.per_period_target_kes = ceil(remaining / months)'''

if old in content:
    content = content.replace(old, new)
    with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\models.py', 'w') as f:
        f.write(content)
    print("Fixed")
else:
    print("Pattern not found")
