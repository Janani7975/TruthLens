import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv
load_dotenv()

def send_analysis_email(to_email, result):
    try:
        sender_email    = os.getenv('EMAIL_ADDRESS', '')
        sender_password = os.getenv('EMAIL_PASSWORD', '')

        if not sender_email or not sender_password:
            print("Email not configured in .env")
            return False

        verdict    = result.get('final_label', 'UNKNOWN')
        confidence = result.get('final_confidence', 0)
        ml         = result.get('ml_result', {})
        wiki       = result.get('wiki_result', {})
        ai_exp     = result.get('ai_explanation', 'Not available')
        risk       = result.get('risk_level', 'UNKNOWN')
        is_fake    = verdict == 'FAKE'

        verdict_color  = '#ff4757' if is_fake else '#2ed573'
        verdict_text   = 'LIKELY FAKE' if is_fake else 'LIKELY REAL'
        wiki_status    = 'Verified' if wiki.get('verified') else 'Not Verified'
        wiki_color     = '#2ed573' if wiki.get('verified') else '#ff4757'

        html = f"""
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body {{ font-family: 'Segoe UI', sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }}
  .container {{ max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }}
  .header {{ background: #1a1a2e; padding: 32px; text-align: center; }}
  .logo {{ font-size: 28px; font-weight: 700; color: #6c63ff; letter-spacing: 2px; }}
  .subtitle {{ color: #888; font-size: 13px; margin-top: 6px; }}
  .verdict-box {{ padding: 24px; text-align: center; background: {verdict_color}15; border-bottom: 3px solid {verdict_color}; }}
  .verdict-text {{ font-size: 24px; font-weight: 700; color: {verdict_color}; }}
  .confidence {{ font-size: 16px; color: #555; margin-top: 6px; }}
  .section {{ padding: 20px 32px; border-bottom: 1px solid #f0f0f0; }}
  .section-title {{ font-size: 12px; font-weight: 700; color: #6c63ff; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px; }}
  .row {{ display: flex; justify-content: space-between; margin-bottom: 8px; }}
  .label {{ color: #888; font-size: 14px; }}
  .value {{ color: #333; font-size: 14px; font-weight: 600; }}
  .ai-text {{ background: #f9f9f9; border-left: 3px solid #6c63ff; padding: 12px 16px; border-radius: 4px; color: #555; font-size: 14px; line-height: 1.7; }}
  .risk-box {{ padding: 16px 32px; text-align: center; background: {'#ff475710' if is_fake else '#2ed57310'}; }}
  .risk-text {{ font-size: 15px; font-weight: 600; color: {verdict_color}; }}
  .footer {{ padding: 20px 32px; text-align: center; color: #aaa; font-size: 12px; background: #f9f9f9; }}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div class="logo">⊙ TruthLens</div>
    <div class="subtitle">AI-Powered Fake News Detection Report</div>
  </div>

  <div class="verdict-box">
    <div class="verdict-text">{'⚠ ' if is_fake else '✔ '}{verdict_text}</div>
    <div class="confidence">Confidence: {confidence}%</div>
  </div>

  <div class="section">
    <div class="section-title">ML Analysis</div>
    <div class="row">
      <span class="label">Classification</span>
      <span class="value">{ml.get('label', verdict)}</span>
    </div>
    <div class="row">
      <span class="label">Confidence</span>
      <span class="value">{ml.get('confidence', confidence)}%</span>
    </div>
    <div class="row">
      <span class="label">Fake Probability</span>
      <span class="value">{ml.get('fake_prob', 'N/A')}%</span>
    </div>
    <div class="row">
      <span class="label">Real Probability</span>
      <span class="value">{ml.get('real_prob', 'N/A')}%</span>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Wikipedia Verification</div>
    <div class="row">
      <span class="label">Status</span>
      <span class="value" style="color:{wiki_color}">{wiki_status}</span>
    </div>
    <div class="row">
      <span class="label">Similarity Score</span>
      <span class="value">{wiki.get('score', 0)} / 1.0</span>
    </div>
    <div class="row">
      <span class="label">Keyword Searched</span>
      <span class="value">{wiki.get('keyword', 'N/A')}</span>
    </div>
  </div>

  <div class="section">
    <div class="section-title">AI Explanation (Groq LLaMA 3.3-70B)</div>
    <div class="ai-text">{ai_exp}</div>
  </div>

  <div class="risk-box">
    <div class="risk-text">
      {'🔴 HIGH RISK — Do not share. Verify with Reuters, AP, or BBC.' if is_fake else '🟢 LOW RISK — Content appears credible. Always verify original source.'}
    </div>
  </div>

  <div class="footer">
    <p>TruthLens — Multi-Layer AI Fake News Detection System</p>
    <p>CMR University | Published in IRJET Vol.13 Issue 03, March 2026</p>
    <p style="margin-top:8px;color:#ccc">
      This report was generated automatically. Do not reply to this email.
    </p>
  </div>
</div>
</body>
</html>
"""
        msg = MIMEMultipart('alternative')
        msg['Subject'] = f"TruthLens Report — {verdict_text} ({confidence}%)"
        msg['From']    = sender_email
        msg['To']      = to_email
        msg.attach(MIMEText(html, 'html'))

        with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
            server.login(sender_email, sender_password)
            server.sendmail(sender_email, to_email, msg.as_string())

        print(f"Email sent to {to_email}")
        return True

    except Exception as e:
        print(f"Email error: {e}")
        return False