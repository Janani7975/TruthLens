def detect_language(text):
    try:
        from langdetect import detect, detect_langs
        lang_code = detect(text)
        langs     = detect_langs(text)

        language_names = {
            'en': 'English', 'hi': 'Hindi', 'ta': 'Tamil',
            'te': 'Telugu', 'kn': 'Kannada', 'ml': 'Malayalam',
            'mr': 'Marathi', 'bn': 'Bengali', 'gu': 'Gujarati',
            'pa': 'Punjabi', 'ur': 'Urdu', 'fr': 'French',
            'de': 'German', 'es': 'Spanish', 'zh': 'Chinese',
            'ja': 'Japanese', 'ar': 'Arabic', 'ru': 'Russian',
            'pt': 'Portuguese', 'it': 'Italian'
        }

        lang_name    = language_names.get(lang_code, lang_code.upper())
        confidence   = round(float(str(langs[0]).split(':')[1]) * 100, 1)
        is_supported = lang_code == 'en'

        return {
            "language":     lang_name,
            "code":         lang_code,
            "confidence":   confidence,
            "is_supported": is_supported,
            "message":      "Supported — full analysis available"
                            if is_supported else
                            f"Limited support — model trained on English only. "
                            f"Detected: {lang_name}. Results may be less accurate."
        }

    except Exception as e:
        return {
            "language":     "Unknown",
            "code":         "unknown",
            "confidence":   0,
            "is_supported": True,
            "message":      "Language detection unavailable"
        }