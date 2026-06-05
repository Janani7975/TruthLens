import pandas as pd
import pickle
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report

# ── FAKE NEWS MODEL ──────────────────────────────────────────
fake_df = pd.read_csv('data/Fake.csv')
true_df = pd.read_csv('data/True.csv')
fake_df['label'] = 0          # 0 = FAKE
true_df['label'] = 1          # 1 = REAL
df = pd.concat([fake_df, true_df]).dropna().reset_index(drop=True)

def clean_text(text):
    text = str(text).lower()
    text = re.sub(r'https?://\S+', '', text)     # remove URLs
    text = re.sub(r'[^a-z\s]', '', text)         # keep only letters
    return text

df['combined'] = (df['title'] + ' ' + df['text']).apply(clean_text)

vectorizer = TfidfVectorizer(max_features=10000, ngram_range=(1,2),
                              stop_words='english')
X = vectorizer.fit_transform(df['combined'])
y = df['label']

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y)

model = LogisticRegression(max_iter=1000, solver='lbfgs')
model.fit(X_train, y_train)
print("Fake News Accuracy:", accuracy_score(y_test, model.predict(X_test)))

pickle.dump(model, open('models/fake_news_model.pkl', 'wb'))
pickle.dump(vectorizer, open('models/fake_news_vectorizer.pkl', 'wb'))

# ── SPAM MODEL ───────────────────────────────────────────────
spam_df = pd.read_csv('data/spam.csv', encoding='latin-1')[['v1','v2']]
spam_df.columns = ['label', 'message']
spam_df['label'] = spam_df['label'].map({'ham': 0, 'spam': 1})
spam_df['clean'] = spam_df['message'].apply(clean_text)

sv = TfidfVectorizer(max_features=5000, ngram_range=(1,2),
                     stop_words='english')
Xs = sv.fit_transform(spam_df['clean'])
ys = spam_df['label']

Xst, Xsv, yst, ysv = train_test_split(
    Xs, ys, test_size=0.2, random_state=42, stratify=ys)

spam_model = LogisticRegression(max_iter=1000, class_weight='balanced')
spam_model.fit(Xst, yst)
print("Spam Accuracy:", accuracy_score(ysv, spam_model.predict(Xsv)))

pickle.dump(spam_model, open('models/spam_model.pkl', 'wb'))
pickle.dump(sv, open('models/spam_vectorizer.pkl', 'wb'))

print("All models saved.")