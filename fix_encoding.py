with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\models.py', 'r', encoding='utf-8', errors='replace') as f:
    content = f.read()

content = content.replace(
    'Safe to call during the initial save() before the object has a pk \x97',
    'Safe to call during the initial save() before the object has a pk -'
)

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\goals\models.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("Fixed encoding issue")
