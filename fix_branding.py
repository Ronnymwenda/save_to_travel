# Fix 1: AppShell.jsx
with open(r'C:\Users\ronny\Desktop\project\frontend\src\components\layout\AppShell.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('Sawa Travels', 'Save to Travel')

with open(r'C:\Users\ronny\Desktop\project\frontend\src\components\layout\AppShell.jsx', 'w', encoding='utf-8') as f:
    f.write(content)
print("AppShell.jsx: Fixed")

# Fix 2: LoginPage.jsx
with open(r'C:\Users\ronny\Desktop\project\frontend\src\pages\LoginPage.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('Sawa Travels', 'Save to Travel')
content = content.replace('East African Travel Savings Platform', 'Save. Plan. Travel East Africa.')

with open(r'C:\Users\ronny\Desktop\project\frontend\src\pages\LoginPage.jsx', 'w', encoding='utf-8') as f:
    f.write(content)
print("LoginPage.jsx: Fixed")

# Fix 3: RegisterPage.jsx
with open(r'C:\Users\ronny\Desktop\project\frontend\src\pages\RegisterPage.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('Sawa Travels', 'Save to Travel')

with open(r'C:\Users\ronny\Desktop\project\frontend\src\pages\RegisterPage.jsx', 'w', encoding='utf-8') as f:
    f.write(content)
print("RegisterPage.jsx: Fixed")
