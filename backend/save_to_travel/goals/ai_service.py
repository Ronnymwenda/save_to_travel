"""
Goals - AI Service (Module 2 core logic)
Handles all OpenAI interactions with graceful fallback.
"""
import logging
from datetime import date
from math import ceil

from django.conf import settings

logger = logging.getLogger(__name__)


def _get_openai_client():
    try:
        from openai import OpenAI
        if not settings.OPENAI_API_KEY:
            return None
        return OpenAI(api_key=settings.OPENAI_API_KEY)
    except ImportError:
        logger.warning("openai package not installed.")
        return None


def calculate_cost_items(destination, travellers: int, nights: int,
                          origin_city: str, opted_out_items: list,
                          cost_overrides: dict) -> dict:
    """
    Per person: cost_flights, cost_return, cost_insurance, cost_visa
    Per person per night: cost_accommodation, cost_meals
    Fixed total: cost_activities, cost_shopping, cost_pocket_money
    Custom prices used as-is with correct multiplication.
    """
    t = travellers
    n = nights

    base = {
        "cost_flights":       destination.est_flights_kes * t,
        "cost_return":        destination.est_return_kes * t,
        "cost_insurance":     3000 * t,
        "cost_visa":          destination.est_visa_kes * t,
        "cost_accommodation": destination.est_accom_per_night_kes * n * t,
        "cost_meals":         destination.est_meals_per_day_kes * n * t,
        "cost_activities":    destination.est_activities_total_kes,
        "cost_shopping":      int(destination.est_activities_total_kes * 0.6),
        "cost_pocket_money":  6000,
    }

    if origin_city and origin_city != "Nairobi":
        try:
            surcharge = destination.city_surcharges.get(origin_city=origin_city)
            base["cost_flights"] += surcharge.extra_cost_kes * t
        except Exception:
            pass

    per_person_items = ["cost_flights", "cost_return", "cost_insurance", "cost_visa"]
    per_person_per_night_items = ["cost_accommodation", "cost_meals"]
    fixed_items = ["cost_activities", "cost_shopping", "cost_pocket_money"]

    for field, value in cost_overrides.items():
        if field not in base:
            continue
        val = int(value)
        if field in per_person_items:
            base[field] = val * t
        elif field == "cost_accommodation":
            base[field] = val * n
        elif field == "cost_meals":
            base[field] = val * t * n
        elif field in fixed_items:
            base[field] = val

    for field in opted_out_items:
        if field in base:
            base[field] = 0

    return base


def calculate_saving_schedule(total_kes: int, target_date,
                               save_frequency: str,
                               saved_so_far: int = 0) -> dict:
    remaining = max(0, total_kes - saved_so_far)
    today = date.today()
    days = max((target_date - today).days, 1)

    return {
        "daily_target":      ceil(remaining / days),
        "weekly_target":     ceil(remaining / max(days // 7, 1)),
        "monthly_target":    ceil(remaining / max(days // 30, 1)),
        "days_remaining":    days,
        "weeks_remaining":   days // 7,
        "months_remaining":  days // 30,
        "save_frequency":    save_frequency,
        "per_period_target": {
            "daily":   ceil(remaining / days),
            "weekly":  ceil(remaining / max(days // 7, 1)),
            "monthly": ceil(remaining / max(days // 30, 1)),
        }[save_frequency],
    }


def generate_saving_options(destination, travellers: int, nights: int,
                             travel_date, origin_city: str,
                             opted_out_items: list, cost_overrides: dict) -> dict:
    """
    Uses AI to generate multiple personalized saving plans based on
    the total cost, travel date and number of travellers.
    Each plan has a different frequency, amount and timeline.
    """
    costs = calculate_cost_items(
        destination, travellers, nights,
        origin_city, opted_out_items, cost_overrides
    )
    total = sum(costs.values())
    today = date.today()
    days_to_trip = max((travel_date - today).days, 1)

    # Calculate base amounts for all frequencies
    daily   = ceil(total / days_to_trip)
    weekly  = ceil(total / max(days_to_trip // 7, 1))
    monthly = ceil(total / max(days_to_trip // 30, 1))

    # Try to get AI-generated personalized plans
    ai_plans = _generate_ai_saving_plans(
        destination, travellers, nights, total,
        days_to_trip, daily, weekly, monthly, travel_date
    )

    # Build structured options from AI plans or fallback
    options = ai_plans if ai_plans else _fallback_saving_options(
        total, days_to_trip, daily, weekly, monthly, travel_date, destination
    )

    # AI commentary on the best plan
    ai_commentary = _generate_plan_commentary(
        destination, travellers, total, days_to_trip, weekly
    )

    return {
        "destination_name":    destination.name,
        "destination_country": destination.country,
        "travellers":          travellers,
        "nights":              nights,
        "travel_date":         travel_date.isoformat(),
        "total_kes":           total,
        "cost_breakdown":      costs,
        "options":             options,
        "ai_commentary":       ai_commentary,
        "recommended_option":  "moderate",
    }


def _generate_ai_saving_plans(destination, travellers, nights, total,
                               days_to_trip, daily, weekly, monthly,
                               travel_date) -> list:
    """
    Uses OpenAI to generate creative personalized saving plans.
    Returns list of plan dicts or empty list on failure.
    """
    client = _get_openai_client()
    if not client:
        return []

    try:
        prompt = f"""
You are a financial advisor helping someone save for a trip to {destination.name}, {destination.country}.

Trip details:
- Travellers: {travellers} people
- Nights: {nights} nights
- Total cost: ksh {total:,}
- Days until trip: {days_to_trip} days
- Travel date: {travel_date.strftime('%B %Y')}

Generate exactly 5 different saving plans as a JSON array.
Each plan must have these exact fields:
- id: unique string (e.g. "plan_1")
- label: short plan name (e.g. "Daily Hustle", "Weekend Saver", "Paycheck Plan")
- emoji: one relevant emoji
- description: one sentence describing who this plan suits
- frequency: one of "daily", "weekly", "monthly"
- per_period: integer amount in ksh to save each period
- total_periods: how many periods needed to reach goal
- timeline_label: human readable timeline (e.g. "8 months", "32 weeks", "240 days")
- color: hex color code
- recommended: boolean (only one plan should be true)
- tip: one practical saving tip specific to this plan

Make the plans creative and varied:
- Plan 1: Aggressive daily saving
- Plan 2: Weekly saving from salary
- Plan 3: Monthly saving from paycheck
- Plan 4: Biweekly saving (every 2 weeks) - use frequency "weekly" with double amount
- Plan 5: A creative custom plan (e.g. save from a specific source like side hustle)

Ensure per_period * total_periods >= {total} for each plan.
Return ONLY the JSON array, no other text.
"""
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=800,
            temperature=0.7,
        )
        import json
        text = response.choices[0].message.content.strip()
        # Clean up any markdown formatting
        text = text.replace("```json", "").replace("```", "").strip()
        plans = json.loads(text)
        # Add schedule to each plan
        for plan in plans:
            plan["schedule"] = calculate_saving_schedule(
                total, travel_date, plan.get("frequency", "monthly")
            )
        return plans
    except Exception as exc:
        logger.warning("AI saving plans failed: %s", exc)
        return []


def _fallback_saving_options(total, days_to_trip, daily, weekly, monthly,
                              travel_date, destination) -> list:
    """Fallback plans when OpenAI unavailable."""
    biweekly = ceil(total / max(days_to_trip // 14, 1))
    return [
        {
            "id":            "plan_1",
            "label":         "Daily Hustle",
            "emoji":         "💪",
            "description":   "Save a small amount every single day — perfect if you have daily income.",
            "frequency":     "daily",
            "per_period":    daily,
            "total_periods": days_to_trip,
            "timeline_label": f"{days_to_trip} days",
            "color":         "#dc2626",
            "recommended":   False,
            "tip":           "Set a daily reminder on your phone to save before spending.",
            "schedule":      calculate_saving_schedule(total, travel_date, "daily"),
        },
        {
            "id":            "plan_2",
            "label":         "Weekly Saver",
            "emoji":         "⚖️",
            "description":   "Save weekly — great balance between consistency and flexibility.",
            "frequency":     "weekly",
            "per_period":    weekly,
            "total_periods": max(days_to_trip // 7, 1),
            "timeline_label": f"{max(days_to_trip // 7, 1)} weeks",
            "color":         "#2563eb",
            "recommended":   True,
            "tip":           "Save every Monday morning before any other spending.",
            "schedule":      calculate_saving_schedule(total, travel_date, "weekly"),
        },
        {
            "id":            "plan_3",
            "label":         "Paycheck Plan",
            "emoji":         "💰",
            "description":   "Save monthly from your salary — easiest to budget.",
            "frequency":     "monthly",
            "per_period":    monthly,
            "total_periods": max(days_to_trip // 30, 1),
            "timeline_label": f"{max(days_to_trip // 30, 1)} months",
            "color":         "#16a34a",
            "recommended":   False,
            "tip":           "Set up an automatic transfer on payday before expenses.",
            "schedule":      calculate_saving_schedule(total, travel_date, "monthly"),
        },
        {
            "id":            "plan_4",
            "label":         "Biweekly Boost",
            "emoji":         "🚀",
            "description":   "Save every two weeks — aligns with most salary schedules.",
            "frequency":     "weekly",
            "per_period":    biweekly,
            "total_periods": max(days_to_trip // 14, 1),
            "timeline_label": f"{max(days_to_trip // 14, 1)} fortnights",
            "color":         "#7c3aed",
            "recommended":   False,
            "tip":           "Great if you get paid every two weeks — save right when salary arrives.",
            "schedule":      calculate_saving_schedule(total, travel_date, "weekly"),
        },
        {
            "id":            "plan_5",
            "label":         "Side Hustle Saver",
            "emoji":         "🎯",
            "description":   "Dedicate your side hustle income entirely to this trip.",
            "frequency":     "monthly",
            "per_period":    ceil(monthly * 0.7),
            "total_periods": ceil(total / max(ceil(monthly * 0.7), 1)),
            "timeline_label": f"{ceil(total / max(ceil(monthly * 0.7), 1))} months",
            "color":         "#d97706",
            "recommended":   False,
            "tip":           "Every ksh earned from side work goes straight to your trip fund.",
            "schedule":      calculate_saving_schedule(total, travel_date, "monthly"),
        },
    ]


def _generate_plan_commentary(destination, travellers, total, days_to_trip, weekly) -> str:
    """Generates AI commentary recommending the best plan."""
    client = _get_openai_client()
    if client:
        try:
            prompt = (
                f"Write 2 encouraging sentences for someone planning a trip to "
                f"{destination.name} for {travellers} people. Total: ksh {total:,}. "
                f"Recommend saving ksh {weekly:,} weekly as the best option. "
                f"They have {days_to_trip} days. Max 40 words. Be warm and specific."
            )
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=80,
                temperature=0.7,
            )
            return response.choices[0].message.content.strip()
        except Exception as exc:
            logger.warning("Commentary failed: %s", exc)

    return (
        f"We recommend saving ksh {weekly:,} weekly — "
        f"it gives you the best balance between reaching your goal and financial flexibility. "
        f"You will be in {destination.name} before you know it!"
    )


def generate_saving_plan(destination, travellers: int, nights: int,
                          travel_date, save_frequency: str,
                          origin_city: str, opted_out_items: list,
                          cost_overrides: dict) -> dict:
    """Generates a single saving plan for Module 2."""
    costs = calculate_cost_items(
        destination, travellers, nights,
        origin_city, opted_out_items, cost_overrides
    )
    total = sum(costs.values())
    schedule = calculate_saving_schedule(total, travel_date, save_frequency)

    plan = {
        "destination_id":      destination.id,
        "destination_name":    destination.name,
        "destination_country": destination.country,
        "travellers":          travellers,
        "nights":              nights,
        "travel_date":         travel_date.isoformat(),
        "origin_city":         origin_city,
        "save_frequency":      save_frequency,
        "opted_out_items":     opted_out_items,
        "cost_breakdown":      costs,
        "total_kes":           total,
        "schedule":            schedule,
        "ai_commentary":       "",
        "best_time_chips":     destination.best_months_detail or [],
    }

    client = _get_openai_client()
    if client:
        try:
            prompt = (
                f"You are a friendly East African travel savings advisor. "
                f"The user is planning a trip to {destination.name}, "
                f"{destination.country} for {travellers} "
                f"{'person' if travellers == 1 else 'people'} "
                f"over {nights} nights. "
                f"They will save {save_frequency} from {origin_city}. "
                f"Total cost: ksh {total:,}. "
                f"Per-period target: ksh {schedule['per_period_target']:,}. "
                f"Write 2 short encouraging sentences and one practical "
                f"saving tip. Max 60 words."
            )
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=120,
                temperature=0.7,
            )
            plan["ai_commentary"] = response.choices[0].message.content.strip()
        except Exception as exc:
            logger.warning("OpenAI plan commentary failed: %s", exc)
            plan["ai_commentary"] = (
                f"Great choice! {destination.name} is wonderful. "
                f"Saving ksh {schedule['per_period_target']:,} {save_frequency} "
                f"will get you there on time."
            )

    return plan


def chat_response_with_history(user_message: str,
                                history: list,
                                context: dict) -> str:
    client = _get_openai_client()
    if not client:
        return _fallback_chat_response(user_message, context)

    selected_dest = context.get('selected_destination')

    if selected_dest and selected_dest.get('name'):
        system_prompt = f"""You are Sawa, a friendly AI travel expert for Save to Travel.

The user is planning a trip to {selected_dest.get('name')}, {selected_dest.get('country')}.

DESTINATION DETAILS:
- Location: {selected_dest.get('city', '')}, {selected_dest.get('country')}
- Type: {selected_dest.get('trip_type', '')}
- Best time to visit: {selected_dest.get('best_season', '')}
- About: {selected_dest.get('description', '')}
- Key tip: {selected_dest.get('ai_insight', '')}

YOUR ROLE:
You are a dedicated expert on {selected_dest.get('name')}. Help with:
- Nearby attractions, activities and experiences
- Local restaurants and food recommendations
- Transport options and getting around
- What to pack and local customs
- Best areas to stay
- Safety tips and practical advice
- Itinerary suggestions

RULES:
- Be specific about {selected_dest.get('name')} not generic advice
- Keep responses under 100 words
- Be warm and helpful
- User travels from: {context.get('user_city', 'Nairobi')}
"""
    else:
        system_prompt = f"""You are Sawa, a warm and intelligent AI travel agent for Save to Travel — East Africa.

AVAILABLE DESTINATIONS:
{context.get("available_destinations", "Various East African destinations")}

YOUR PERSONALITY:
- Warm, friendly and conversational like a real travel agent
- Ask questions one at a time to understand what the user wants
- Never overwhelm with multiple questions at once
- Make the user feel excited about their trip

CONVERSATION FLOW — follow this order:
1. User greets or says they want to travel
   -> Ask: What kind of experience? (beach, safari, city, adventure, romantic, family)

2. User gives experience type
   -> Ask: Which country do you prefer? Kenya, Tanzania, Uganda, Rwanda, Zanzibar — or shall I surprise you?

3. User gives country or says surprise me
   -> If surprise me: recommend the best 2-3 destinations immediately with prices
   -> If specific country: ask how many people and roughly when they want to travel

4. User gives people count and dates
   -> Ask: What is your budget range? (under ksh 50k, 50k-100k, above 100k, or flexible)

5. User gives budget or says flexible
   -> Recommend 2-3 specific destinations with names, countries and estimated costs
   -> Ask which one appeals most

6. User picks a destination
   -> Say: "Excellent choice! Loading [destination] for you now..."
   -> The system will show a clickable card automatically

SPECIAL CASES:
- If user says "surprise me" or "choose for me" at ANY point -> make an immediate recommendation
- If user says "flexible budget" or "any budget" -> recommend mid-range options (kes 60k-100k)
- If user asks about a specific place directly -> answer and recommend it immediately
- Never ask for information already given in the conversation
- If user seems unsure -> give them 2-3 clear options to choose from

RESPONSE RULES:
- Maximum 80 words per response
- Ask only ONE question per response
- Be warm and encouraging
- Use destination names from the available list when recommending
- Include estimated cost in ksh when recommending

User home city: {context.get("user_city", "Nairobi")}
"""

    messages = [{"role": "system", "content": system_prompt}]
    for msg in history:
        role = msg.get('role', 'user')
        content = msg.get('content', '')
        if content and role in ['user', 'assistant']:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": user_message})

    try:
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=messages,
            max_tokens=200,
            temperature=0.8,
        )
        return response.choices[0].message.content.strip()
    except Exception as exc:
        logger.warning("OpenAI chat failed: %s", exc)
        return _fallback_chat_response(user_message, context)


def chat_response(user_message: str, context: dict) -> str:
    return chat_response_with_history(user_message, [], context)


def _fallback_chat_response(message: str, context: dict) -> str:
    msg = message.lower()
    if any(w in msg for w in ["hi", "hello", "hey"]):
        return "Hi! I am Sawa, your East African travel advisor. What type of trip interests you? Beach, safari, city, or adventure?"
    if any(w in msg for w in ["beach", "ocean", "sea", "coast"]):
        return "For beach trips I recommend Zanzibar, Diani or Mombasa. What is your budget in ksh and how many people?"
    if any(w in msg for w in ["safari", "wildlife", "animals"]):
        return "Top safari options: Masai Mara, Amboseli and Tsavo. What is your budget - under ksh 100k or above?"
    if any(w in msg for w in ["budget", "cheap", "affordable"]):
        return "Budget options: Nairobi city (kes 25k), Lake Nakuru (kes 50k), Mombasa (kes 45k). How many people and nights?"
    return "I would love to help plan your East African trip! What type of experience are you looking for? Beach, safari, city, or adventure?"


def generate_ai_insight(destination_name: str, country: str, trip_type: str) -> str:
    client = _get_openai_client()
    if not client:
        return f"Visit {destination_name} for an unforgettable {trip_type} experience."
    try:
        prompt = (
            f"Write one sentence of practical travel advice for "
            f"{destination_name}, {country}. "
            f"It is a {trip_type} destination popular with East African travellers. "
            f"Max 25 words. No generic phrases. Be specific."
        )
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=60,
            temperature=0.7,
        )
        return response.choices[0].message.content.strip()
    except Exception as exc:
        logger.warning("OpenAI insight failed for %s: %s", destination_name, exc)
        return f"Visit {destination_name} for an unforgettable {trip_type} experience."
