import re

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\destinations\tasks.py', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Replace fetch_best_season function
old1 = re.search(r'def fetch_best_season\(.*?(?=\ndef |\Z)', content, re.DOTALL)
if old1:
    new1 = '''def fetch_best_season(lat, lon):
    """
    Uses Open-Meteo forecast API to estimate best travel season.
    Falls back to Jun-Oct if unavailable.
    """
    try:
        resp = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "monthly": "precipitation_sum,temperature_2m_max",
                "forecast_months": 12,
            },
            timeout=10,
        )
        resp.raise_for_status()
        data = resp.json()
        monthly_rain = data.get("monthly", {}).get("precipitation_sum", [])

        if not monthly_rain or len(monthly_rain) < 12:
            return "Jun-Oct", []

        MONTH_NAMES = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        ]

        chips = []
        dry_months = []

        for i, rain in enumerate(monthly_rain[:12]):
            rain = rain or 0
            name = MONTH_NAMES[i]
            if rain > 80:
                chip_type = "avoid"
            elif rain > 50:
                chip_type = "short_rains"
            elif rain < 20:
                chip_type = "best_weather"
                dry_months.append(i)
            else:
                chip_type = "best_price"

            chips.append({
                "month": name,
                "type": chip_type,
                "label": {
                    "avoid": "Avoid",
                    "short_rains": "Short rains",
                    "best_weather": "Best weather",
                    "best_price": "Best price",
                }[chip_type]
            })

        if dry_months:
            start = MONTH_NAMES[dry_months[0]]
            end = MONTH_NAMES[dry_months[-1]]
            best_season = f"{start}-{end}" if start != end else start
        else:
            best_season = "Jun-Oct"

        return best_season, chips

    except Exception as exc:
        logger.warning("Open-Meteo fetch failed: %s", exc)
        return "Jun-Oct", []

'''
    content = content[:old1.start()] + new1 + content[old1.end():]
    print("fetch_best_season: Fixed")
else:
    print("fetch_best_season: Pattern not found")

# Fix 2: Replace generate_ai_insight function
old2 = re.search(r'def generate_ai_insight\(.*?(?=\ndef |\Z)', content, re.DOTALL)
if old2:
    new2 = '''def generate_ai_insight(name, country, trip_type):
    """
    Generates a travel insight without OpenAI.
    Uses smart templates based on trip type.
    """
    insights = {
        "beach": f"Visit {name} for pristine beaches and crystal clear waters - perfect for swimming and snorkelling.",
        "safari": f"{name} offers incredible wildlife viewing opportunities with some of the most diverse ecosystems.",
        "city": f"Explore {name}\'s vibrant culture, local cuisine, and rich history for an unforgettable city experience.",
        "cultural": f"{name} is steeped in history and culture - a must-visit for travellers seeking authentic experiences.",
        "adventure": f"{name} offers thrilling outdoor adventures in some of {country}\'s most spectacular natural landscapes.",
        "mountain": f"The breathtaking scenery around {name} makes it one of {country}\'s most rewarding destinations for nature lovers.",
    }
    return insights.get(trip_type, f"Discover the beauty of {name} - one of {country}\'s most captivating destinations.")

'''
    content = content[:old2.start()] + new2 + content[old2.end():]
    print("generate_ai_insight: Fixed")
else:
    print("generate_ai_insight: Pattern not found")

with open(r'C:\Users\ronny\Desktop\project\backend\save_to_travel\destinations\tasks.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done!")
