import os
from groq import Groq
from dotenv import load_dotenv
load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

def generate_ai_report(text, ml_result):
    try:
        prompt = f"""Analyze this news/SMS content for misinformation indicators.
Content: {text[:1000]}
ML Classification: {ml_result['label']} ({ml_result['confidence']}% confidence)

Provide a 2-3 sentence analysis explaining:
1. Specific linguistic indicators (sensationalism, emotional language, lack of sources)
2. Whether the content appears credible
3. What a reader should do before sharing

Be clear and direct."""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=300,
            temperature=0.3
        )
        return response.choices[0].message.content
    except Exception as e:
        return f"AI analysis unavailable: {str(e)}"