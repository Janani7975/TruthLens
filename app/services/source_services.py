CREDIBLE_SOURCES = [
    'reuters.com', 'apnews.com', 'bbc.com', 'bbc.co.uk',
    'theguardian.com', 'nytimes.com', 'washingtonpost.com',
    'thehindu.com', 'ndtv.com', 'timesofindia.com',
    'indianexpress.com', 'hindustantimes.com', 'pib.gov.in',
    'nature.com', 'science.org', 'who.int', 'cdc.gov'
]

FAKE_SOURCES = [
    'beforeitsnews.com', 'worldnewsdailyreport.com',
    'empirenews.net', 'thelastlineofdefense.org',
    'nbc.com.co', 'abcnews.com.co', 'usatoday.com.co',
    'newslo.com', 'nationalreport.net'
]

def check_source_credibility(url):
    try:
        from urllib.parse import urlparse
        domain = urlparse(url).netloc.lower()
        domain = domain.replace('www.', '')

        for src in CREDIBLE_SOURCES:
            if src in domain:
                return {
                    "domain":  domain,
                    "status":  "CREDIBLE",
                    "message": f"{domain} is a known credible news source",
                    "color":   "green"
                }

        for src in FAKE_SOURCES:
            if src in domain:
                return {
                    "domain":  domain,
                    "status":  "KNOWN FAKE",
                    "message": f"{domain} is a known misinformation source",
                    "color":   "red"
                }

        return {
            "domain":  domain,
            "status":  "UNKNOWN",
            "message": f"{domain} is not in our database — verify manually",
            "color":   "orange"
        }
    except Exception:
        return {
            "domain":  url,
            "status":  "ERROR",
            "message": "Could not check source",
            "color":   "gray"
        }