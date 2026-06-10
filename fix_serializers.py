with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\serializers.py', 'r') as f:
    content = f.read()

old = '''    message = serializers.CharField(
        max_length=500, required=False, default="",
        help_text="Optional freeform message from the chat input."
    )'''

new = '''    def validate_travel_date(self, value):
        from datetime import date
        if value <= date.today():
            raise serializers.ValidationError("Travel date must be in the future.")
        return value

    message = serializers.CharField(
        max_length=500, required=False, default="",
        help_text="Optional freeform message from the chat input."
    )'''

if old in content:
    content = content.replace(old, new)
    with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\serializers.py', 'w') as f:
        f.write(content)
    print("Fixed")
else:
    print("Pattern not found")
