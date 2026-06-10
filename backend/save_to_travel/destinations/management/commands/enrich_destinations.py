import time
import requests
from django.core.management.base import BaseCommand
from django.conf import settings
from destinations.models import Destination


class Command(BaseCommand):
    help = "Enriches destinations missing photos or descriptions"

    def handle(self, *args, **options):
        self.enrich_descriptions()
        self.enrich_photos()

    def enrich_descriptions(self):
        missing = Destination.objects.filter(is_active=True, description="")
        self.stdout.write(f"Fetching descriptions for {missing.count()} destinations...")
        fixed = 0

        for dest in missing:
            try:
                # Try name + country first
                query = requests.utils.quote(f"{dest.name}")
                resp = requests.get(
                    f"https://en.wikipedia.org/api/rest_v1/page/summary/{query}",
                    timeout=8,
                    headers={"User-Agent": "SaveToTravel/1.0"},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    extract = data.get("extract", "")
                    if extract and len(extract) > 50:
                        sentences = extract.split(". ")
                        dest.description = ". ".join(sentences[:3]).strip()
                        if not dest.description.endswith("."):
                            dest.description += "."
                        dest.save(update_fields=["description"])
                        fixed += 1
                        self.stdout.write(f"  OK: {dest.name}")
                    else:
                        self.stdout.write(f"  Skip: {dest.name} (no extract)")
                else:
                    self.stdout.write(f"  Skip: {dest.name} (status {resp.status_code})")
                time.sleep(0.2)
            except Exception as exc:
                self.stdout.write(self.style.ERROR(f"  Error {dest.name}: {exc}"))

        self.stdout.write(self.style.SUCCESS(f"Descriptions fixed: {fixed}"))

    def enrich_photos(self):
        key = settings.UNSPLASH_ACCESS_KEY
        if not key:
            self.stdout.write(self.style.ERROR("UNSPLASH_ACCESS_KEY not set"))
            return

        missing = Destination.objects.filter(is_active=True, photo_url="")
        self.stdout.write(f"Fetching photos for {missing.count()} destinations...")
        fixed = 0

        for dest in missing:
            try:
                resp = requests.get(
                    "https://api.unsplash.com/search/photos",
                    params={
                        "query": f"{dest.name} {dest.country} travel",
                        "per_page": 1,
                        "orientation": "landscape",
                    },
                    headers={"Authorization": f"Client-ID {key}"},
                    timeout=10,
                )
                if resp.status_code == 403:
                    self.stdout.write(self.style.WARNING(
                        f"Unsplash rate limit hit after {fixed} photos. "
                        f"Wait 1 hour and run again."
                    ))
                    break
                if resp.status_code == 200:
                    results = resp.json().get("results", [])
                    if results:
                        dest.photo_url = results[0]["urls"]["regular"]
                        dest.save(update_fields=["photo_url"])
                        fixed += 1
                        self.stdout.write(f"  Photo: {dest.name}")
                    else:
                        self.stdout.write(f"  No photo found: {dest.name}")
                time.sleep(0.6)
            except Exception as exc:
                self.stdout.write(self.style.ERROR(f"  Error {dest.name}: {exc}"))

        self.stdout.write(self.style.SUCCESS(f"Photos fixed: {fixed}"))
