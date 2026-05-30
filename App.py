import os
import requests
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session
from dotenv import load_dotenv
from notion_client import Client

load_dotenv()

app = Flask(__name__)
# Secure the session with a fallback string if the random byte generation isn't configured
app.secret_key = os.getenv("FLASK_SECRET_KEY", os.urandom(24))

api_key = os.getenv("OPENROUTER_API_KEY")
notion_token = os.getenv("NOTION_TOKEN")
notion_db_id = os.getenv("NOTION_DATABASE_ID")

notion = Client(auth=notion_token) if notion_token else None

LORE_FILE = "lore.txt"


def format_system_prompt(tone):
    if tone.lower() == "casual":
        return (
            "You're Weaver, a helpful assistant for worldbuilding, D&D, and storytelling. "
            "Speak casually, like a knowledgeable friend at the table."
        )
    else:
        return (
            "You're Weaver, an ancient oracle who answers D&D and fantasy questions with "
            "prophetic mystery. Speak in riddles and poetic prose, as if reading from the stars."
        )


def save_to_lore(prompt, response):
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with open(LORE_FILE, "a", encoding="utf-8") as f:
        f.write(f"\n[{timestamp}]\n[User]: {prompt}\n[Weaver]: {response}\n")


def ask_weaver(prompt, tone, history):
    headers = {
        "Authorization": f"Bearer {api_key}",
        "HTTP-Referer": "http://localhost",  # OpenRouter requires this for ranking analytics
        "X-Title": "Weaver",
        "Content-Type": "application/json"
    }

    messages = [{"role": "system", "content": format_system_prompt(tone)}]
    for msg in history:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": prompt})

    # Updated to the Kimi K2.6 Free Endpoint and fixed the dict syntax
    data = {
        "model": "moonshotai/kimi-k2.6:free",
        "messages": messages
    }

    res = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers=headers,
        json=data,
        timeout=30
    )
    res.raise_for_status()
    
    reply = res.json()["choices"][0]["message"]["content"].strip()
    save_to_lore(prompt, reply)
    return reply


def save_to_notion(title, content):
    if not notion or not notion_db_id:
        return False, "Notion not configured."
    try:
        notion.pages.create(
            parent={"database_id": notion_db_id},
            properties={
                "Name": {"title": [{"text": {"content": title}}]},
                "Note": {"rich_text": [{"text": {"content": content[:2000]}}]}
            }
        )
        return True, "Saved to Notion."
    except Exception as e:
        return False, str(e)


@app.route("/")
def index():
    session.setdefault("tone", "casual")
    session.setdefault("history", [])
    return render_template("index.html")


@app.route("/character")
def character():
    return render_template("character.html")


@app.route("/ask", methods=["POST"])
def ask():
    data = request.get_json()
    prompt = data.get("prompt", "").strip()
    if not prompt:
        return jsonify({"error": "Empty prompt"}), 400

    tone = session.get("tone", "casual")
    history = session.get("history", [])

    try:
        reply = ask_weaver(prompt, tone, history)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

    history.append({"role": "user", "content": prompt})
    history.append({"role": "assistant", "content": reply})
    session["history"] = history[-20:]  # Keep last 10 full exchanges

    return jsonify({"reply": reply, "tone": tone})


@app.route("/tone", methods=["POST"])
def set_tone():
    data = request.get_json()
    tone = data.get("tone", "casual").lower()
    if tone not in ("casual", "mystic"):
        return jsonify({"error": "Invalid tone"}), 400
    session["tone"] = tone
    return jsonify({"tone": tone})


@app.route("/notion", methods=["POST"])
def notion_save():
    data = request.get_json()
    title = data.get("title", "").strip()
    content = data.get("content", "").strip()
    if not title or not content:
        return jsonify({"error": "Title and content required"}), 400
    ok, msg = save_to_notion(title, content)
    return jsonify({"success": ok, "message": msg})


@app.route("/clear", methods=["POST"])
def clear_history():
    session["history"] = []
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(debug=True)