import requests
from newspaper import Article

def extract_article_from_url(url):
    try:
        article = Article(url)
        article.download()
        article.parse()

        title = article.title or ''
        text  = article.text  or ''
        authors = article.authors or []
        publish_date = str(article.publish_date) if article.publish_date else 'Unknown'
        source_url = url

        if not text or len(text) < 50:
            return {"error": "Could not extract article content from this URL"}

        full_text = title + ' ' + text

        return {
            "success":       True,
            "title":         title,
            "text":          text,
            "full_text":     full_text[:5000],
            "authors":       authors,
            "publish_date":  publish_date,
            "source_url":    source_url,
            "word_count":    len(text.split())
        }

    except Exception as e:
        return {"error": f"Failed to fetch URL: {str(e)}"}