import pickle, re

fake_model = pickle.load(open('models/fake_news_model.pkl', 'rb'))
fake_vec   = pickle.load(open('models/fake_news_vectorizer.pkl', 'rb'))
spam_model = pickle.load(open('models/spam_model.pkl', 'rb'))
spam_vec   = pickle.load(open('models/spam_vectorizer.pkl', 'rb'))

def clean(text):
    text = str(text).lower()
    text = re.sub(r'https?://\S+', '', text)
    text = re.sub(r'[^a-z\s]', '', text)
    return text

def detect_fake_news(text):
    cleaned = clean(text)
    vec     = fake_vec.transform([cleaned])
    prob    = fake_model.predict_proba(vec)[0]
    label   = fake_model.predict(vec)[0]
    conf    = round(float(max(prob)) * 100, 1)
    return {
        "label":     "REAL" if label == 1 else "FAKE",
        "confidence": conf,
        "fake_prob":  round(float(prob[0]) * 100, 1),
        "real_prob":  round(float(prob[1]) * 100, 1)
    }

def detect_spam(text):
    cleaned = clean(text)
    vec     = spam_vec.transform([cleaned])
    prob    = spam_model.predict_proba(vec)[0]
    label   = spam_model.predict(vec)[0]
    conf    = round(float(max(prob)) * 100, 1)
    return {
        "label":     "SPAM" if label == 1 else "HAM",
        "confidence": conf,
        "spam_prob":  round(float(prob[1]) * 100, 1)
    }