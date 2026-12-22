# Meal Planner 🌀

Family meal planner with weekly schedule, recipe cards, shopping list, and Ori AI suggestions.

**Stack:** Flask backend + vanilla JS/CSS (no frontend framework). Can be wrapped in Capacitor for Android/iOS native apps.

## Quick Start

```bash
cd /home/<user>/mealplanner

# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run
python app/backend.py
```

Open `http://localhost:5001`

## Ori AI Setup

Set your Ollama endpoint (or OpenAI key):

```bash
export OLLAMA_BASE_URL=http://localhost:11434
export OLLAMA_MODEL=minimax-m2.7:cloud
```

The app uses Ollama by default. If `OPENAI_API_KEY` is set instead, it falls back to OpenAI.

## Mobile App (Android)

```bash
./rebuild.sh
```

Outputs: `android/app/build/outputs/apk/debug/app-debug.apk`

## File Structure

```
mealplanner/
├── app/
│   ├── backend.py         # Flask API
│   └── data/              # JSON store (meals, schedule, settings)
├── templates/
│   └── index.html         # Single-page app
├── static/
│   ├── js/app.js          # Client-side JS
│   ├── css/style.css      # Styles
│   └── manifest.json       # PWA manifest
├── build_web.py           # Builds dist/ for Capacitor
├── rebuild.sh             # Rebuilds Android APK
└── capacitor.config.json  # Capacitor config
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/meals` | GET/POST | List/add meals |
| `/api/meals/<id>` | PATCH | Update meal (steps, tools, description) |
| `/api/schedule` | GET/POST | Get/save weekly schedule |
| `/api/shopping-list` | GET | Aggregated shopping list |
| `/api/suggest` | POST | Ori AI meal suggestions |
| `/api/recipes/generate` | POST | Ori AI: generate steps + tools |
| `/api/settings` | GET/POST | Household size |