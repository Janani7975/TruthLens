import wikipedia, re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

SKIP_WORDS = {'Breaking','News','Today','Share','Click',
              'Read','More','Latest','Update','Report'}
THRESHOLD  = 0.15

def get_keywords(text):
    words = re.findall(r'[A-Z][a-z]{2,}|[A-Z]{2,}', text)
    return [w for w in words if w not in SKIP_WORDS][:4]

def verify_with_wikipedia(text):
    keywords = get_keywords(text)
    if not keywords:
        return {"verified": False, "score": 0.0,
                "keyword": "N/A",
                "reason": "No verifiable keywords found"}
    best_score   = 0.0
    best_keyword = ""
    best_summary = ""
    for kw in keywords:
        try:
            results = wikipedia.search(kw)
            if not results:
                continue
            page    = wikipedia.page(results[0])
            summary = page.content[:500]
            tfidf   = TfidfVectorizer()
            vecs    = tfidf.fit_transform([text, summary])
            score   = float(
                cosine_similarity(vecs[0], vecs[1])[0][0])
            if score > best_score:
                best_score   = score
                best_keyword = kw
                best_summary = summary[:200]
        except Exception:
            continue
    verified = best_score >= THRESHOLD
    return {
        "verified":     verified,
        "score":        round(best_score, 3),
        "keyword":      best_keyword,
        "wiki_excerpt": best_summary,
        "threshold":    THRESHOLD
    }