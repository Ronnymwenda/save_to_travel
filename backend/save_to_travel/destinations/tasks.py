"""
Destinations - Live Data Fetcher
Fetches real destinations from Geoapify, photos from Unsplash,
descriptions from Wikipedia, AI insights from OpenAI.
Best season calculated from coordinates - no Open-Meteo needed.
"""
import logging
import math
import requests
from django.conf import settings
from django.utils import timezone
import time

logger = logging.getLogger(__name__)

SEARCH_REGIONS = [
    {"country": "Kenya",    "lat": -1.2921, "lon": 36.8219, "radius": 600000},
    {"country": "Tanzania", "lat": -6.3690, "lon": 34.8888, "radius": 600000},
    {"country": "Uganda",   "lat":  0.3476, "lon": 32.5825, "radius": 400000},
    {"country": "Rwanda",   "lat": -1.9403, "lon": 29.8739, "radius": 200000},
    {"country": "Ethiopia", "lat":  9.1450, "lon": 40.4897, "radius": 500000},
]

PLACE_CATEGORIES = (
    "tourism.attraction,"
    "tourism.sights,"
    "beach,"
    "national_park,"
    "natural,"
    "accommodation.hotel,"
    "entertainment,"
    "sport,"
    "heritage"
)

NAIROBI_LAT = -1.2921
NAIROBI_LON = 36.8219


def haversine_distance(lat1, lon1, lat2, lon2):
    R = 6371
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (math.sin(dphi / 2) ** 2
         + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2)
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def estimate_flight_price(lat, lon):
    distance = haversine_distance(NAIROBI_LAT, NAIROBI_LON, lat, lon)
    if distance < 100:
        return 3000
    elif distance < 300:
        return 7000
    elif distance < 600:
        return 12000
    elif distance < 1000:
        return 18000
    else:
        return 25000


def get_best_season(lat, lon):
    """
    Returns best travel season based on coordinates.
    Uses well-known East African rainfall patterns.
    No external API needed - completely reliable.
    """
    MONTH_NAMES = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ]

    # East Africa has predictable seasons based on latitude
    if lat > 2:
        # Northern - Ethiopia, Northern Kenya
        best_season = "Oct-Feb"
        season_map = {
            0: "best_price",    # Jan
            1: "best_weather",  # Feb
            2: "short_rains",   # Mar
            3: "avoid",         # Apr
            4: "avoid",         # May
            5: "best_price",    # Jun
            6: "best_price",    # Jul
            7: "best_price",    # Aug
            8: "best_price",    # Sep
            9: "best_weather",  # Oct
            10: "best_weather", # Nov
            11: "best_price",   # Dec
        }
    elif lat > -1:
        # Central - Nairobi, Uganda, Rwanda
        best_season = "Jul-Oct"
        season_map = {
            0: "best_price",    # Jan
            1: "best_price",    # Feb
            2: "short_rains",   # Mar
            3: "avoid",         # Apr
            4: "avoid",         # May
            5: "best_price",    # Jun
            6: "best_weather",  # Jul
            7: "best_weather",  # Aug
            8: "best_weather",  # Sep
            9: "best_weather",  # Oct
            10: "short_rains",  # Nov
            11: "best_price",   # Dec
        }
    elif lat > -5:
        # Coastal Kenya, Northern Tanzania
        best_season = "Jun-Oct"
        season_map = {
            0: "best_price",    # Jan
            1: "best_price",    # Feb
            2: "short_rains",   # Mar
            3: "avoid",         # Apr
            4: "avoid",         # May
            5: "best_weather",  # Jun
            6: "best_weather",  # Jul
            7: "best_weather",  # Aug
            8: "best_weather",  # Sep
            9: "best_weather",  # Oct
            10: "short_rains",  # Nov
            11: "best_price",   # Dec
        }
    else:
        # Southern Tanzania
        best_season = "May-Oct"
        season_map = {
            0: "short_rains",   # Jan
            1: "short_rains",   # Feb
            2: "avoid",         # Mar
            3: "avoid",         # Apr
            5: "best_weather",  # Jun
            6: "best_weather",  # Jul
            7: "best_weather",  # Aug
            8: "best_weather",  # Sep
            9: "best_weather",  # Oct
            10: "best_price",   # Nov
            11: "best_price",   # Dec
        }

    chips = []
    for i in range(12):
        chip_type = season_map.get(i, "best_price")
        chips.append({
            "month": MONTH_NAMES[i],
            "type": chip_type,
            "label": {
                "avoid": "Avoid",
                "short_rains": "Short rains",
                "best_weather": "Best weather",
                "best_price": "Best price",
            }[chip_type],
        })

    return best_season, chips


def fetch_geoapify_places(lat, lon, radius, country):
    key = settings.GEOAPIFY_API_KEY
    if not key:
        logger.warning("GEOAPIFY_API_KEY not set")
        return []
    try:
        resp = requests.get(
            "https://api.geoapify.com/v2/places",
            params={
                "categories": PLACE_CATEGORIES,
                "filter": f"circle:{lon},{lat},{radius}",
                "limit": 100,
                "lang": "en",
                "apiKey": key,
            },
            timeout=30,
        )
        resp.raise_for_status()
        features = resp.json().get("features", [])
        logger.info("Geoapify returned %d places for %s", len(features), country)
        return features
    except Exception as exc:
        logger.error("Geoapify fetch failed for %s: %s", country, exc)
        return []


def fetch_place_details(place_id):
    key = settings.GEOAPIFY_API_KEY
    if not key:
        return {}
    try:
        resp = requests.get(
            "https://api.geoapify.com/v2/place-details",
            params={"id": place_id, "apiKey": key},
            timeout=15,
        )
        resp.raise_for_status()
        features = resp.json().get("features", [])
        if features:
            return features[0].get("properties", {})
    except Exception as exc:
        logger.warning("Place details fetch failed for %s: %s", place_id, exc)
    return {}


def fetch_unsplash_photo(query):
    key = settings.UNSPLASH_ACCESS_KEY
    if not key:
        return ""
    try:
        resp = requests.get(
            "https://api.unsplash.com/search/photos",
            params={
                "query": query,
                "per_page": 1,
                "orientation": "landscape",
            },
            headers={
                "Authorization": f"Client-ID {key}",
                "Accept-Version": "v1",
            },
            timeout=10,
        )
        if resp.status_code == 403:
            logger.warning("Unsplash rate limit hit — using fallback photo")
            return ""
        if resp.status_code == 401:
            logger.warning("Unsplash API key invalid")
            return ""
        resp.raise_for_status()
        results = resp.json().get("results", [])
        if results:
            return results[0]["urls"]["regular"]
    except Exception as exc:
        logger.warning("Unsplash fetch failed for %s: %s", query, exc)
    return ""

def fetch_wikipedia_description(name, country):
    try:
        query = f"{name} {country}"
        resp = requests.get(
            f"https://en.wikipedia.org/api/rest_v1/page/summary/{requests.utils.quote(query)}",
            timeout=8,
            headers={"User-Agent": "SaveToTravel/1.0"},
        )
        if resp.status_code == 200:
            extract = resp.json().get("extract", "")
            sentences = extract.split(". ")
            return ". ".join(sentences[:3]) + "."
    except Exception as exc:
        logger.warning("Wikipedia fetch failed for %s: %s", name, exc)
    return ""


def generate_ai_insight(name, country, trip_type):
    """
    Uses OpenAI to generate a short travel insight.
    Falls back to smart templates if OpenAI fails.
    """
    try:
        from openai import OpenAI
        if settings.OPENAI_API_KEY:
            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            prompt = (
                f"Write one sentence of practical travel advice for "
                f"{name}, {country}. It is a {trip_type} destination "
                f"popular with East African travellers. Max 25 words. "
                f"Be specific and useful. No generic phrases."
            )
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=60,
                temperature=0.7,
            )
            return response.choices[0].message.content.strip()
    except Exception as exc:
        logger.warning("OpenAI insight failed for %s: %s", name, exc)

    # Fallback templates
    insights = {
        "beach": (
            f"Visit {name} for pristine beaches and crystal clear waters "
            f"- perfect for swimming, snorkelling and relaxation."
        ),
        "safari": (
            f"{name} offers incredible wildlife viewing with some of "
            f"East Africa's most diverse ecosystems and the Big Five."
        ),
        "city": (
            f"Explore {name}'s vibrant culture, local cuisine, and rich "
            f"history for an unforgettable urban East African experience."
        ),
        "cultural": (
            f"{name} is steeped in history - a must-visit for travellers "
            f"seeking authentic East African culture and heritage."
        ),
        "adventure": (
            f"{name} offers thrilling outdoor adventures in some of "
            f"{country}'s most spectacular natural landscapes."
        ),
        "mountain": (
            f"The breathtaking scenery around {name} makes it one of "
            f"{country}'s most rewarding destinations for nature lovers."
        ),
    }
    return insights.get(
        trip_type,
        f"Discover the beauty of {name} - one of {country}'s most remarkable destinations."
    )


def classify_trip_type(categories):
    cats = str(categories).lower()
    if "beach" in cats:
        return "beach"
    elif "national_park" in cats or "natural" in cats:
        return "safari"
    elif "hotel" in cats or "accommodation" in cats:
        return "city"
    elif "heritage" in cats or "sights" in cats:
        return "cultural"
    elif "sport" in cats or "entertainment" in cats:
        return "adventure"
    else:
        return "city"


def fetch_destination_data():
    """
    Main fetch function. Called by management command and Celery beat.
    """
    from destinations.models import Destination

    logger.info("fetch_destination_data: starting")
    created = 0
    updated = 0
    errors = 0

    for region in SEARCH_REGIONS:
        places = fetch_geoapify_places(
            region["lat"], region["lon"],
            region["radius"], region["country"]
        )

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
                place_id = props.get("place_id", "")

                details = {}
                if place_id:
                    details = fetch_place_details(place_id)

                flight_price = estimate_flight_price(lat, lon)
                photo_url = fetch_unsplash_photo(f"{name} {country}")
                time.sleep(0.5)                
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
                else:
                    updated += 1

            except Exception as exc:
                errors += 1
                logger.error("Error processing place: %s", exc)

    summary = {"created": created, "updated": updated, "errors": errors}
    logger.info("fetch_destination_data complete: %s", summary)
    return summary