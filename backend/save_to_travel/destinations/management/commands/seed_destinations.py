from django.core.management.base import BaseCommand
from destinations.seed_data import seed


class Command(BaseCommand):
    help = "Seeds the database with East African travel destinations."

    def handle(self, *args, **options):
        self.stdout.write("Seeding destinations...")
        seed()
        self.stdout.write(self.style.SUCCESS("Done."))