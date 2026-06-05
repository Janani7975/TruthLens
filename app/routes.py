from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from app.services.ml_service import detect_fake_news, detect_spam
from app.services.wikipedia_service import verify_with_wikipedia
from app.services.ai_report_service import generate_ai_report
from app.services.combination_engine import combine_results
from database.db import (save_search, get_history, get_stats,
                          delete_all, get_user_by_email, create_user)
import sqlite3
import datetime

api = Blueprint('api', __name__)


# ── AUTH ──────────────────────────────────────────────────────

@api.route('/auth/login', methods=['POST'])
def login_user():
    data     = request.json or {}
    email    = data.get('email', '').strip()
    password = data.get('password', '')
    user     = get_user_by_email(email)
    if not user:
        return jsonify({"error": "No account found with this email"}), 401
    if not check_password_hash(user['password_hash'], password):
        return jsonify({"error": "Incorrect password"}), 401
    session['user_id']    = user['id']
    session['user_email'] = user['email']
    return jsonify({"status": "success", "email": user['email']})


@api.route('/auth/register', methods=['POST'])
def register_user():
    data     = request.json or {}
    email    = data.get('email', '').strip()
    password = data.get('password', '')
    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400
    hashed  = generate_password_hash(password)
    success = create_user(email, hashed)
    if not success:
        return jsonify({"error": "This email is already registered"}), 409
    return jsonify({"status": "success"})


@api.route('/auth/demo', methods=['POST'])
def demo_login():
    user = get_user_by_email('demo@truthlens.com')
    if user:
        session['user_id']    = user['id']
        session['user_email'] = user['email']
        return jsonify({"status": "success", "email": user['email']})
    return jsonify({"error": "Demo account not available"}), 500


@api.route('/auth/logout', methods=['POST'])
def logout_api():
    session.clear()
    return jsonify({"status": "logged out"})


@api.route('/auth/me', methods=['GET'])
def get_me():
    if 'user_id' not in session:
        return jsonify({"error": "Not logged in"}), 401
    return jsonify({
        "user_id": session['user_id'],
        "email":   session['user_email']
    })


# ── DETECTION ─────────────────────────────────────────────────

@api.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "message": "TruthLens is running"})


@api.route('/detect/fake-news', methods=['POST'])
def fake_news_only():
    data = request.json or {}
    text = data.get('text', '')
    if not text:
        return jsonify({"error": "No text provided"}), 400
    return jsonify(detect_fake_news(text))


@api.route('/detect/spam', methods=['POST'])
def spam_only():
    data = request.json or {}
    text = data.get('text', '')
    return jsonify(detect_spam(text))


@api.route('/verify/wikipedia', methods=['POST'])
def wiki_only():
    data = request.json or {}
    text = data.get('text', '')
    return jsonify(verify_with_wikipedia(text))


@api.route('/analyze-full', methods=['POST'])
def full_analysis():
    try:
        data = request.json or {}
        text = data.get('text', '')
        if len(text.strip()) < 10:
            return jsonify({"error": "Text too short"}), 400
        ml     = detect_fake_news(text)
        wiki   = verify_with_wikipedia(text)
        ai_exp = generate_ai_report(text, ml)
        result = combine_results(ml, wiki, ai_exp)
        user_id = session.get('user_id')
        save_search(text[:200], result['final_label'],
                    result['final_confidence'], user_id)
        return jsonify({"status": "success", "data": result})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@api.route('/history', methods=['GET'])
def history():
    user_id = session.get('user_id')
    return jsonify(get_history(user_id))


@api.route('/history/chart', methods=['GET'])
def history_chart():
    try:
        user_id = session.get('user_id')
        conn    = sqlite3.connect('database/truthlens.db')
        if user_id:
            rows = conn.execute(
                "SELECT verdict, confidence, timestamp FROM searches "
                "WHERE user_id=? ORDER BY id DESC LIMIT 10",
                (user_id,)).fetchall()
        else:
            rows = conn.execute(
                "SELECT verdict, confidence, timestamp FROM searches "
                "ORDER BY id DESC LIMIT 10").fetchall()
        conn.close()
        return jsonify([{
            "verdict":    r[0],
            "confidence": r[1],
            "timestamp":  r[2]
        } for r in reversed(rows)])
    except Exception as e:
        return jsonify([])


@api.route('/statistics', methods=['GET'])
def statistics():
    return jsonify(get_stats())


@api.route('/privacy/delete-data', methods=['DELETE'])
def delete_data():
    user_id = session.get('user_id')
    delete_all(user_id)
    return jsonify({"status": "deleted"})


# ── URL ANALYZER ──────────────────────────────────────────────

@api.route('/analyze-url', methods=['POST'])
def analyze_url():
    try:
        from app.services.url_service import extract_article_from_url
        data = request.json or {}
        url  = data.get('url', '').strip()
        if not url:
            return jsonify({"error": "No URL provided"}), 400
        if not url.startswith('http'):
            return jsonify({"error": "Invalid URL"}), 400
        article = extract_article_from_url(url)
        if 'error' in article:
            return jsonify(article), 400
        text   = article['full_text']
        ml     = detect_fake_news(text)
        wiki   = verify_with_wikipedia(text)
        ai_exp = generate_ai_report(text, ml)
        result = combine_results(ml, wiki, ai_exp)
        user_id = session.get('user_id')
        save_search(text[:200], result['final_label'],
                    result['final_confidence'], user_id)
        return jsonify({
            "status":  "success",
            "article": article,
            "data":    result
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# ── BATCH ANALYZER ────────────────────────────────────────────

@api.route('/analyze-batch', methods=['POST'])
def analyze_batch():
    try:
        data  = request.json or {}
        texts = data.get('texts', [])
        if not texts or not isinstance(texts, list):
            return jsonify({"error": "Provide a list of texts"}), 400
        if len(texts) > 10:
            return jsonify({"error": "Maximum 10 texts"}), 400
        results = []
        for text in texts:
            text = str(text).strip()
            if len(text) < 5:
                results.append({"text": text, "error": "Too short"})
                continue
            ml = detect_fake_news(text)
            results.append({
                "text":       text[:100],
                "label":      ml['label'],
                "confidence": ml['confidence'],
                "fake_prob":  ml['fake_prob'],
                "real_prob":  ml['real_prob']
            })
        return jsonify({"status": "success", "results": results,
                        "total": len(results)})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# ── SOURCE CHECKER ────────────────────────────────────────────

@api.route('/check-source', methods=['POST'])
def check_source():
    try:
        from app.services.source_service import check_source_credibility
        url = (request.json or {}).get('url', '')
        return jsonify(check_source_credibility(url))
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    

@api.route('/send-email-report', methods=['POST'])
def send_email_report():
    try:
        from app.services.email_service import send_analysis_email
        data   = request.json or {}
        result = data.get('result', {})
        email  = session.get('user_email', '')

        if not email:
            return jsonify({"error": "Not logged in"}), 401

        inner = result.get('data', result)
        sent  = send_analysis_email(email, inner)

        if sent:
            return jsonify({"status": "success",
                            "message": f"Report sent to {email}"})
        else:
            return jsonify({"error": "Email sending failed. Check .env configuration"}), 500

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500
    

@api.route('/detect-language', methods=['POST'])
def detect_language_route():
    try:
        from app.services.language_service import detect_language
        text = (request.json or {}).get('text', '')
        if len(text) < 10:
            return jsonify({"error": "Text too short"}), 400
        return jsonify(detect_language(text))
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── DOWNLOAD REPORT ───────────────────────────────────────────

@api.route('/download-report', methods=['POST'])
def download_report():
    try:
        from flask import Response

        raw    = request.json or {}
        outer  = raw.get('result', raw)
        result = outer.get('data', outer)

        verdict    = str(result.get('final_label',
                         result.get('label', 'N/A')))
        confidence = str(result.get('final_confidence',
                         result.get('confidence', 'N/A')))
        ml         = result.get('ml_result', {}) or {}
        wiki       = result.get('wiki_result', {}) or {}
        ai_text    = str(result.get('ai_explanation', 'Not available'))
        is_fake    = verdict == 'FAKE'
        timestamp  = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

        report = f"""
=====================================
   TRUTHLENS DETECTION REPORT
=====================================
Generated : {timestamp}
User      : {session.get('user_email', 'Guest')}

VERDICT   : {"LIKELY FAKE" if is_fake else "LIKELY REAL"}
Confidence: {confidence}%
Risk Level: {"HIGH" if is_fake else "LOW"}

-------------------------------------
ML ANALYSIS
-------------------------------------
Classification : {ml.get('label', verdict)}
Confidence     : {ml.get('confidence', confidence)}%
Fake prob      : {ml.get('fake_prob', 'N/A')}%
Real prob      : {ml.get('real_prob', 'N/A')}%

-------------------------------------
WIKIPEDIA VERIFICATION
-------------------------------------
Status         : {"Verified" if wiki.get('verified') else "Not Verified"}
Similarity     : {wiki.get('score', 0)} (threshold: 0.15)
Keyword        : {wiki.get('keyword', 'N/A')}

-------------------------------------
AI EXPLANATION (Groq LLaMA 3.3-70B)
-------------------------------------
{ai_text}

-------------------------------------
RECOMMENDATION
-------------------------------------
{"HIGH RISK: Do not share. Verify with Reuters, AP, or BBC."
 if is_fake else
 "LOW RISK: Content appears credible. Verify original source."}

=====================================
  TruthLens — CMR University 2025-26
  Published in IRJET Vol.13 Issue 03
=====================================
"""
        return Response(
            report,
            mimetype='text/plain',
            headers={
                'Content-Disposition':
                    'attachment; filename=truthlens_report.txt'
            }
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500