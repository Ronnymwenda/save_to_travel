"""
Destinations — Seed Data
Populates the database with East African destinations on first run.
Run with: python manage.py shell -c "from destinations.seed_data import seed; seed()"
Or call seed() inside a migration / management command.
"""
from destinations.models import Destination, CityTransportSurcharge

DESTINATIONS = [
    {
        "name": "Zanzibar",
        "country": "Tanzania",
        "city": "Stone Town",
        "trip_type": "beach",
        "description": "Spice island paradise with pristine beaches, historic Stone Town, and turquoise waters.",
        "ai_insight": "Book dhow sunset cruises in advance — they sell out in high season.",
        "est_flights_kes": 18000,
        "est_return_kes": 18000,
        "est_accom_per_night_kes": 4500,
        "est_meals_per_day_kes": 1500,
        "est_activities_total_kes": 16000,
        "est_visa_kes": 5000,
        "best_season": "Jun-Oct",
        "is_international": True,
        "best_months_detail": [
            {"month": "Jun-Jul", "label": "Best price", "type": "best_price"},
            {"month": "Aug-Sep", "label": "Best weather", "type": "best_weather"},
            {"month": "Oct-Nov", "label": "Short rains", "type": "short_rains"},
            {"month": "Mar-May", "label": "Avoid", "type": "avoid"},
        ],
    },
    {
        "name": "Masai Mara",
        "country": "Kenya",
        "city": "Narok",
        "trip_type": "safari",
        "description": "World-famous wildlife reserve, home of the Great Migration and the Big Five.",
        "ai_insight": "Visit July–October to witness the wildebeest migration crossing the Mara River.",
        "est_flights_kes": 12000,
        "est_return_kes": 12000,
        "est_accom_per_night_kes": 8000,
        "est_meals_per_day_kes": 2000,
        "est_activities_total_kes": 20000,
        "est_visa_kes": 0,
        "best_season": "Jul-Sep",
        "is_international": False,
        "best_months_detail": [
            {"month": "Jul-Oct", "label": "Migration season", "type": "best_weather"},
            {"month": "Jan-Mar", "label": "Green season", "type": "best_price"},
            {"month": "Apr-Jun", "label": "Long rains", "type": "avoid"},
        ],
    },
    {
        "name": "Mombasa",
        "country": "Kenya",
        "city": "Mombasa",
        "trip_type": "beach",
        "description": "Kenya's coastal city with old town charm, white sand beaches, and great seafood.",
        "ai_insight": "Diani Beach is 30 minutes south — stay there for quieter, cleaner sands.",
        "est_flights_kes": 8000,
        "est_return_kes": 8000,
        "est_accom_per_night_kes": 3500,
        "est_meals_per_day_kes": 1200,
        "est_activities_total_kes": 12000,
        "est_visa_kes": 0,
        "best_season": "Jun-Oct",
        "is_international": False,
        "best_months_detail": [
            {"month": "Jun-Oct", "label": "Best weather", "type": "best_weather"},
            {"month": "Dec-Mar", "label": "Good value", "type": "best_price"},
            {"month": "Apr-May", "label": "Long rains", "type": "avoid"},
        ],
    },
    {
        "name": "Nairobi",
        "country": "Kenya",
        "city": "Nairobi",
        "trip_type": "city",
        "description": "East Africa's cosmopolitan capital — safari parks, food scene, and the Karen Blixen museum.",
        "ai_insight": "Nairobi National Park is the only game reserve with a city skyline backdrop.",
        "est_flights_kes": 3000,
        "est_return_kes": 3000,
        "est_accom_per_night_kes": 3000,
        "est_meals_per_day_kes": 1000,
        "est_activities_total_kes": 8000,
        "est_visa_kes": 0,
        "best_season": "Year-round",
        "is_international": False,
        "best_months_detail": [
            {"month": "Jan-Feb", "label": "Best weather", "type": "best_weather"},
            {"month": "Jun-Sep", "label": "Dry season", "type": "best_price"},
            {"month": "Apr-May", "label": "Long rains", "type": "avoid"},
        ],
    },
    {
        "name": "Kampala",
        "country": "Uganda",
        "city": "Kampala",
        "trip_type": "city",
        "description": "Uganda's vibrant capital, gateway to gorilla trekking in Bwindi Impenetrable Forest.",
        "ai_insight": "Add a Jinja day trip for source-of-the-Nile white-water rafting.",
        "est_flights_kes": 14000,
        "est_return_kes": 14000,
        "est_accom_per_night_kes": 3500,
        "est_meals_per_day_kes": 1200,
        "est_activities_total_kes": 15000,
        "est_visa_kes": 5500,
        "best_season": "Jun-Oct",
        "is_international": True,
        "best_months_detail": [
            {"month": "Jun-Sep", "label": "Dry season", "type": "best_weather"},
            {"month": "Dec-Feb", "label": "Best price", "type": "best_price"},
            {"month": "Mar-May", "label": "Long rains", "type": "avoid"},
        ],
    },
    {
        "name": "Kigali",
        "country": "Rwanda",
        "city": "Kigali",
        "trip_type": "city",
        "description": "Africa's cleanest city — remarkable for its history, safety, and gorilla trekking access.",
        "ai_insight": "Kigali is the safest city in East Africa and a great base for Nyungwe Forest.",
        "est_flights_kes": 16000,
        "est_return_kes": 16000,
        "est_accom_per_night_kes": 4000,
        "est_meals_per_day_kes": 1400,
        "est_activities_total_kes": 14000,
        "est_visa_kes": 0,
        "best_season": "Jun-Oct",
        "is_international": True,
        "best_months_detail": [
            {"month": "Jun-Sep", "label": "Dry season", "type": "best_weather"},
            {"month": "Dec-Jan", "label": "Short dry", "type": "best_price"},
            {"month": "Oct-Nov", "label": "Short rains", "type": "short_rains"},
        ],
    },
]

CITY_SURCHARGES = [
    # Extra ksh to reach Zanzibar from non-Nairobi cities
    {"origin_city": "Meru", "destination_name": "Zanzibar", "extra_cost_kes": 8000},
    {"origin_city": "Eldoret", "destination_name": "Zanzibar", "extra_cost_kes": 6000},
    {"origin_city": "Kisumu", "destination_name": "Zanzibar", "extra_cost_kes": 5000},
    {"origin_city": "Mombasa", "destination_name": "Zanzibar", "extra_cost_kes": -4000},  # Closer
    # Masai Mara surcharges
    {"origin_city": "Mombasa", "destination_name": "Masai Mara", "extra_cost_kes": 5000},
    {"origin_city": "Kisumu", "destination_name": "Masai Mara", "extra_cost_kes": -3000},
    {"origin_city": "Meru", "destination_name": "Masai Mara", "extra_cost_kes": 3000},
]


def seed():
    """Run this to populate destinations on first install."""
    created = 0
    for data in DESTINATIONS:
        surcharges = data.pop("best_months_detail", [])
        # best_months_detail stays in data — pop only what's not a model field
        data_copy = {**data, "best_months_detail": surcharges}
        dest, is_new = Destination.objects.update_or_create(
            name=data["name"], country=data["country"],
            defaults=data_copy
        )
        if is_new:
            created += 1

    for surcharge in CITY_SURCHARGES:
        try:
            dest = Destination.objects.get(name=surcharge["destination_name"])
            CityTransportSurcharge.objects.update_or_create(
                origin_city=surcharge["origin_city"],
                destination=dest,
                defaults={"extra_cost_kes": surcharge["extra_cost_kes"]},
            )
        except Destination.DoesNotExist:
            pass

    print(f"Seed complete: {created} new destinations, {len(CITY_SURCHARGES)} surcharges.")