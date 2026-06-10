from django.core.management.base import BaseCommand
from destinations.tasks import fetch_destination_data


class Command(BaseCommand):
    help = "Fetches real destinations from Geoapify, Unsplash, Wikipedia and Open-Meteo"

    def handle(self, *args, **options):
        self.stdout.write("Fetching destinations from APIs...")
        result = fetch_destination_data()
        self.stdout.write(self.style.SUCCESS(
            f"Done! Created: {result['created']}, "
            f"Updated: {result['updated']}, "
            f"Errors: {result['errors']}"
        ))