"""Meal Planner — Flask backend."""
from __future__ import annotations

import json
import os
from datetime import date, timedelta
from pathlib import Path

from flask import Flask, jsonify, request, render_template
import openai

app = Flask(__name__, template_folder='../templates', static_folder='../static')
APP_ROOT = Path(__file__).parent
DATA_DIR = APP_ROOT / "data"
DATA_DIR.mkdir(exist_ok=True)
MEALS_FILE    = DATA_DIR / "meals.json"
SCHEDULE_FILE = DATA_DIR / "schedule.json"
SETTINGS_FILE = DATA_DIR / "settings.json"
CHECKED_FILE  = DATA_DIR / "checked.json"


# ── Seed data ────────────────────────────────────────────────────────────────
# portion: per-person amount string

DEFAULT_MEALS = {
    "breakfast": [
        {"id": "b1", "name": "Scrambled eggs on toast",
         "tags": ["quick", "protein"],
         "portion": {"eggs": "2", "bread": "2 slices", "butter": "knob"}},
        {"id": "b2", "name": "Overnight oats with berries",
         "tags": ["healthy", "meal-prep"],
         "portion": {"oats": "50g", "milk": "150ml", "berries": "80g", "honey": "1 tsp"}},
        {"id": "b3", "name": "Avocado toast with poached eggs",
         "tags": ["healthy", "protein"],
         "portion": {"avocado": "½", "eggs": "2", "bread": "2 slices"}},
        {"id": "b4", "name": "Full English breakfast",
         "tags": ["weekend", "protein"],
         "portion": {"eggs": "2", "bacon": "2 rashers", "sausage": "2", "tomato": "½", "bread": "1 slice"}},
        {"id": "b5", "name": "Smoothie bowl",
         "tags": ["healthy", "quick"],
         "portion": {"banana": "1", "berries": "80g", "yoghurt": "100g", "granola": "30g"}},
        {"id": "b6", "name": "Pancakes with maple syrup",
         "tags": ["weekend", "treat"],
         "portion": {"flour": "100g", "eggs": "1", "milk": "150ml", "maple syrup": "2 tbsp"}},
        {"id": "b7", "name": "Greek yoghurt with granola",
         "tags": ["quick", "healthy"],
         "portion": {"yoghurt": "150g", "granola": "40g"}},
        {"id": "b8", "name": "Bacon sandwich",
         "tags": ["quick", "protein"],
         "portion": {"bacon": "2 rashers", "bread": "2 slices"}},
    ],
    "lunch": [
        {"id": "l1", "name": "Chicken caesar salad",
         "tags": ["protein", "healthy"],
         "portion": {"chicken": "100g", "lettuce": "1 bowl", "parmesan": "20g", "croutons": "handful"}},
        {"id": "l2", "name": "Tomato soup with bread",
         "tags": ["budget", "comfort"],
         "portion": {"tomatoes": "3", "onion": "½", "garlic": "1 clove", "bread": "1 roll"}},
        {"id": "l3", "name": "Tuna mayo jacket potato",
         "tags": ["budget", "protein"],
         "portion": {"potato": "1 large", "tuna": "1 can", "mayonnaise": "1 tbsp"}},
        {"id": "l4", "name": "Falafel wrap with hummus",
         "tags": ["vegetarian", "filling"],
         "portion": {"falafel": "3", "wrap": "1", "hummus": "2 tbsp", "lettuce": "handful"}},
        {"id": "l5", "name": "Egg mayo ciabatta",
         "tags": ["quick", "protein"],
         "portion": {"eggs": "2", "mayonnaise": "1 tbsp", "ciabatta": "½"}},
        {"id": "l6", "name": "Left-over stir-fry",
         "tags": ["budget", "quick"],
         "portion": {"leftover vegetables": "1 bowl", "noodles": "80g", "soy sauce": "1 tbsp"}},
        {"id": "l7", "name": "BLT sandwich",
         "tags": ["classic", "filling"],
         "portion": {"bacon": "3 rashers", "lettuce": "2 leaves", "tomato": "2 slices", "mayonnaise": "1 tsp", "bread": "2 slices"}},
        {"id": "l8", "name": "Lentil soup",
         "tags": ["budget", "healthy", "vegetarian"],
         "portion": {"lentils": "80g", "onion": "½", "carrot": "1", "celery": "1 stick"}},
    ],
    "dinner": [
        {"id": "d1", "name": "Spaghetti bolognese",
         "tags": ["family", "budget"],
         "portion": {"minced beef": "100g", "pasta": "80g", "tinned tomatoes": "½ can", "onion": "½"}},
        {"id": "d2", "name": "Chicken stir-fry with rice",
         "tags": ["quick", "healthy"],
         "portion": {"chicken breast": "100g", "broccoli": "florets", "peppers": "½", "rice": "75g"}},
        {"id": "d3", "name": "Fish and chips",
         "tags": ["weekend", "treat"],
         "portion": {"fish fillet": "1", "potatoes": "2 medium", "mushy peas": "3 tbsp"}},
        {"id": "d4", "name": "Vegetable curry with rice",
         "tags": ["vegetarian", "budget"],
         "portion": {"curry powder": "2 tbsp", "coconut milk": "½ can", "chickpeas": "½ can", "rice": "75g"}},
        {"id": "d5", "name": "Beef tacos",
         "tags": ["family", "fun"],
         "portion": {"minced beef": "100g", "taco shells": "2", "lettuce": "handful", "cheese": "30g"}},
        {"id": "d6", "name": "Roast chicken with potatoes",
         "tags": ["weekend", "family"],
         "portion": {"whole chicken": "¼", "potatoes": "2", "carrots": "1"}},
        {"id": "d7", "name": "Pasta primavera",
         "tags": ["vegetarian", "healthy"],
         "portion": {"pasta": "80g", "courgette": "½", "tinned tomatoes": "½ can", "parmesan": "15g"}},
        {"id": "d8", "name": "Salmon with new potatoes",
         "tags": ["healthy", "protein"],
         "portion": {"salmon": "1 fillet", "new potatoes": "200g", "green beans": "50g"}},
        {"id": "d9", "name": "Sausage and mash",
         "tags": ["budget", "comfort"],
         "portion": {"sausages": "2", "mashed potato": "1 cup"}},
        {"id": "d10", "name": "Vegetable lasagne",
         "tags": ["vegetarian", "family"],
         "portion": {"lasagne sheets": "3", "courgette": "½", "tinned tomatoes": "½ can", "ricotta": "50g"}},
        {"id": "d11", "name": "Sweet and sour pork",
         "tags": ["family", "classic"],
         "portion": {"pork": "100g", "pineapple": "2 rings", "peppers": "½", "rice": "75g"}},
        {"id": "d12", "name": "Chilli con carne with rice",
         "tags": ["budget", "family"],
         "portion": {"minced beef": "100g", "kidney beans": "¼ can", "tinned tomatoes": "½ can", "rice": "75g"}},
    ],
}


def load_json(path: Path, default: dict | list) -> dict | list:
    if path.exists():
        return json.loads(path.read_text())
    return default


def save_json(path: Path, data: dict | list) -> None:
    path.write_text(json.dumps(data, indent=2))


def get_settings() -> dict:
    return load_json(SETTINGS_FILE, {"household_size": 4})


# ── Routes ───────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/meals")
def get_meals():
    meals = load_json(MEALS_FILE, DEFAULT_MEALS)
    return jsonify(meals)


@app.route("/api/meals", methods=["POST"])
def add_meal():
    data = request.json
    meal_type = data.get("type")
    name = data.get("name", "").strip()
    tags = data.get("tags", [])
    portion = data.get("portion", {})
    steps = data.get("steps", [])
    tools = data.get("tools", [])
    if not meal_type or not name or meal_type not in DEFAULT_MEALS:
        return jsonify({"error": "Invalid meal type or name"}), 400

    meals = load_json(MEALS_FILE, DEFAULT_MEALS)
    new_id = f"{meal_type[0]}{len(meals.get(meal_type, [])) + 1}_{hash(name) % 10000}"
    new_meal = {"id": new_id, "name": name, "tags": tags, "portion": portion, "description": data.get("description", ""), "steps": steps, "tools": tools}
    meals.setdefault(meal_type, []).append(new_meal)
    save_json(MEALS_FILE, meals)
    return jsonify(new_meal), 201


@app.route("/api/schedule")
def get_schedule():
    schedule = load_json(SCHEDULE_FILE, {})
    if not schedule:
        return jsonify(generate_week_schedule())
    return jsonify(schedule)


@app.route("/api/schedule", methods=["POST"])
def save_schedule():
    data = request.json
    save_json(SCHEDULE_FILE, data)
    return jsonify({"status": "ok"})


@app.route("/api/settings", methods=["GET", "POST"])
def settings():
    if request.method == "POST":
        data = request.json
        save_json(SETTINGS_FILE, data)
        return jsonify(get_settings())
    return jsonify(get_settings())


def generate_week_schedule() -> dict:
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    schedule = {}
    for i in range(7):
        day = monday + timedelta(days=i)
        schedule[day.isoformat()] = {"breakfast": None, "lunch": None, "dinner": None}
    return schedule


@app.route("/api/suggest", methods=["GET", "POST"])
def suggest_meals():
    openai_key  = os.environ.get("OPENAI_API_KEY")
    ollama_base = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
    ollama_model = os.environ.get("OLLAMA_MODEL", "minimax-m2.7:cloud")
    if not openai_key and not ollama_base:
        return jsonify({"error": "Set OPENAI_API_KEY or OLLAMA_BASE_URL env var first."}), 500

    schedule = load_json(SCHEDULE_FILE, {})
    meals    = load_json(MEALS_FILE, DEFAULT_MEALS)

    planned = {}
    for day_meals in schedule.values():
        for mt, name in day_meals.items():
            if name:
                planned.setdefault(mt, []).append(name)

    prompt = (
        "Meal planner. Reply JSON array only: [{"type":"breakfast|lunch|dinner","name":"Meal Name","tags":["tag"],"portion":{"ingredient":"amount"}}]. "
        "Do not include any markdown or explanation. Keep JSON minimal."
    )
    if planned:
        planned_str = ", ".join([f"{mt}:{name}" for mt, names in planned.items() for name in names])
        prompt = f"Already planned: {planned_str}. Suggest meals not in that list."


    try:
        if ollama_base:
            import urllib.request
            payload = json.dumps({
                "model": ollama_model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.8,
                "stream": False,
                "max_tokens": 400,
            }).encode()
            req = urllib.request.Request(
                f"{ollama_base}/v1/chat/completions",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=30) as r:
                resp = json.loads(r.read())
            raw = resp["choices"][0]["message"]["content"].strip()
        else:
            client = openai.OpenAI(api_key=openai_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.8,
            )
            raw = response.choices[0].message.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1].strip().lstrip("json").strip()
        suggestions = json.loads(raw)
        return jsonify({"suggestions": suggestions})
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/shopping-list/checked", methods=["GET"])
def get_checked():
    return jsonify(load_json(CHECKED_FILE, []))


@app.route("/api/shopping-list/checked", methods=["POST"])
def save_checked():
    save_json(CHECKED_FILE, request.json or [])
    return jsonify({"status": "ok"})


@app.route("/api/shopping-list")
def get_shopping_list():
    schedule  = load_json(SCHEDULE_FILE, generate_week_schedule())
    meals     = load_json(MEALS_FILE, DEFAULT_MEALS)
    settings  = get_settings()
    hh_size   = settings.get("household_size", 4)
    checked   = load_json(CHECKED_FILE, [])

    portion_map   = {m["id"]: m.get("portion", {}) for meals_list in meals.values() for m in meals_list}
    meal_name_map = {m["id"]: m["name"] for meals_list in meals.values() for m in meals_list}
    found_names   = set()

    ingredient_counts: dict = {}
    meals_without_portions: list = []

    for day_meals in schedule.values():
        for meal_type, meal_name in day_meals.items():
            if not meal_name:
                continue
            matched = False
            for mid, portion in portion_map.items():
                if meal_name_map.get(mid) == meal_name:
                    matched = True
                    if not portion and meal_name not in found_names:
                        meals_without_portions.append({"name": meal_name, "type": meal_type})
                    for ingredient, amt in portion.items():
                        if ingredient not in ingredient_counts:
                            ingredient_counts[ingredient] = {"per_person": amt, "occurrences": 0}
                        ingredient_counts[ingredient]["occurrences"] += 1
                    found_names.add(meal_name)
                    break
            if not matched and meal_name not in found_names:
                meals_without_portions.append({"name": meal_name, "type": meal_type})
                found_names.add(meal_name)

    shopping = [
        {"ingredient": ing, "per_person": d["per_person"],
         "total": f"{d['per_person']} × {hh_size} × {d['occurrences']}", "raw": ing}
        for ing, d in sorted(ingredient_counts.items())
    ]
    return jsonify({
        "items": shopping,
        "household_size": hh_size,
        "checked": checked,
        "meals_without_portions": meals_without_portions,
    })


@app.route("/api/recipes/generate", methods=["POST"])
def generate_recipe():
    """Use Ori (Ollama) to generate steps and tools for a given meal name."""
    openai_key   = os.environ.get("OPENAI_API_KEY")
    ollama_base  = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
    ollama_model = os.environ.get("OLLAMA_MODEL", "minimax-m2.7:cloud")
    if not openai_key and not ollama_base:
        return jsonify({"error": "Set OPENAI_API_KEY or OLLAMA_BASE_URL env var first."}), 500
    data = request.json
    meal_name = (data.get("meal_name") or "").strip()
    meal_type = (data.get("meal_type") or "").strip()
    if not meal_name:
        return jsonify({"error": "meal_name is required"}), 400

    # Find the meal's portion data for context
    meals = load_json(MEALS_FILE, DEFAULT_MEALS)
    portion = {}
    tags = []
    for meals_list in meals.values():
        for m in meals_list:
            if m["name"] == meal_name:
                portion = m.get("portion", {})
                tags = m.get("tags", [])
                break

    portion_str = json.dumps(portion, ensure_ascii=False) if portion else "unknown"
    tags_str = ", ".join(tags) if tags else ""

    prompt = (
        f"Recipe for: {meal_name} ({meal_type}).\n"
        f"Ingredients per person: {portion_str}\n"
        f"Tags: {tags_str}\n\n"
        f'Respond ONLY with this exact JSON structure, no markdown or commentary:\n'
        f'{{"description": "2-sentence description of the dish", "steps": ["step 1", "step 2", ...], "tools": ["tool 1", "tool 2", ...]}}'
    )

    try:
        if ollama_base:
            import urllib.request
            payload = json.dumps({
                "model": ollama_model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.7,
                "stream": False,
                "max_tokens": 500,
            }).encode()
            req = urllib.request.Request(
                f"{ollama_base}/v1/chat/completions",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=30) as r:
                resp = json.loads(r.read())
            raw = resp["choices"][0]["message"]["content"].strip()
        else:
            client = openai.OpenAI(api_key=openai_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.7,
            )
            raw = response.choices[0].message.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1].strip().lstrip("json").strip()
        result = json.loads(raw)
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/meals/<meal_id>", methods=["PATCH"])
def update_meal(meal_id):
    """Update steps and/or tools for an existing meal. Lookup by id or name."""
    data = request.json
    meals = load_json(MEALS_FILE, DEFAULT_MEALS)
    # meal_id might be the actual id or a URL-encoded name
    for meals_list in meals.values():
        for m in meals_list:
            if m["id"] == meal_id or m["name"] == meal_id:
                if "description" in data:
                    m["description"] = data["description"]
                if "steps" in data:
                    m["steps"] = data["steps"]
                if "tools" in data:
                    m["tools"] = data["tools"]
                save_json(MEALS_FILE, meals)
                return jsonify(m)
    return jsonify({"error": "Meal not found"}), 404


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)

@app.route("/dist/<path:filename>")
def serve_dist(filename):
    from flask import send_from_directory
    return send_from_directory(APP_ROOT.parent / "dist", filename)


@app.route("/api/capacitor-config")
def capacitor_config():
    return jsonify({
        "server_url": "http://localhost:5001",
        "app_id": "com.mealplanner.app",
    })
