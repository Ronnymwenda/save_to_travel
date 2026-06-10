from django.core.management.base import BaseCommand
from destinations.tasks import (
    fetch_geoapify_places,
    fetch_unsplash_photo,
    fetch_wikipedia_description,
    get_best_season,
    generate_ai_insight,
    classify_trip_type,
    estimate_flight_price,
)
from destinations.models import Destination
from django.utils import timezone
import time

EXTRA_REGIONS = [
    {"country": "Uganda",   "lat":  0.3476,  "lon": 32.5825, "radius": 500000},
    {"country": "Uganda",   "lat":  0.6500,  "lon": 30.2500, "radius": 300000},
    {"country": "Rwanda",   "lat": -1.9403,  "lon": 29.8739, "radius": 250000},
    {"country": "Ethiopia", "lat":  9.0054,  "lon": 38.7636, "radius": 400000},
    {"country": "Ethiopia", "lat": 13.4967,  "lon": 39.4753, "radius": 300000},
    {"country": "Tanzania", "lat": -6.1722,  "lon": 35.7395, "radius": 300000},
    {"country": "Tanzania", "lat": -3.3869,  "lon": 36.6830, "radius": 200000},
    {"country": "Kenya",    "lat": -4.0435,  "lon": 39.6682, "radius": 200000},
    {"country": "Kenya",    "lat":  0.5143,  "lon": 35.2698, "radius": 200000},
]


class Command(BaseCommand):
    help = "Fetches more destinations for underrepresented countries"

    def handle(self, *args, **options):
        created = 0
        updated = 0
        errors = 0

        for region in EXTRA_REGIONS:
            self.stdout.write(f"Fetching {region['country']}...")
            places = fetch_geoapify_places(
                region["lat"], region["lon"],
                region["radius"], region["country"]
            )
            self.stdout.write(f"  Found {len(places)} places")

            for place in places:
                try:
                    props = place.get("properties", {})
                    name = props.get("name", "").strip()
                    if not name or len(name) < 3:
                        continue

                    geometry = place.get("geometry", {})
                    coords = geometry.get("coordinates", [])
                    if len(coords) < 2:
                        continue
                    lon, lat = coords[0], coords[1]

                    country = props.get("country", region["country"])
                    city = props.get("city", props.get("county", ""))
                    categories = props.get("categories", [])
                    trip_type = classify_trip_type(categories)

                    flight_price = estimate_flight_price(lat, lon)
                    photo_url = fetch_unsplash_photo(f"{name} {country}")
                    description = fetch_wikipedia_description(name, country)
                    best_season, chips = get_best_season(lat, lon)
                    ai_insight = generate_ai_insight(name, country, trip_type)

                    dest, is_new = Destination.objects.update_or_create(
                        name=name,
                        country=country,
                        defaults={
                            "city": city,
                            "trip_type": trip_type,
                            "description": description,
                            "ai_insight": ai_insight,
                            "est_flights_kes": flight_price,
                            "est_return_kes": flight_price,
                            "est_accom_per_night_kes": 3500,
                            "est_meals_per_day_kes": 1200,
                            "est_activities_total_kes": 12000,
                            "est_visa_kes": 0,
                            "best_season": best_season,
                            "best_months_detail": chips,
                            "photo_url": photo_url,
                            "is_active": True,
                            "is_international": country.lower() != "kenya",
                            "last_fetched": timezone.now(),
                        }
                    )

                    if is_new:
                        created += 1
                        self.stdout.write(f"  Created: {name}, {country}")
                    else:
                        updated += 1

                    time.sleep(0.3)

                except Exception as exc:
                    errors += 1
                    self.stdout.write(self.style.ERROR(f"  Error: {exc}"))

        self.stdout.write(self.style.SUCCESS(
            f"Done! Created: {created}, Updated: {updated}, Errors: {errors}"
        ))
