def combine_results(ml_result, wiki_result, ai_explanation):
    ml_conf      = ml_result["confidence"]
    ml_label     = ml_result["label"]
    wiki_verified = wiki_result.get("verified", False)

    if 40 <= ml_conf <= 60:
        if wiki_verified:
            final_label = "REAL"
            final_conf  = min(ml_conf + 15, 75)
        else:
            final_label = "FAKE"
            final_conf  = min(ml_conf + 10, 70)

    elif ml_conf > 80:
        if (ml_label == "REAL" and wiki_verified) or \
           (ml_label == "FAKE" and not wiki_verified):
            final_label = ml_label
            final_conf  = min(ml_conf + 5, 99)
        else:
            final_label = ml_label
            final_conf  = max(ml_conf - 15, 50)
    else:
        final_label = ml_label
        final_conf  = ml_conf

    return {
        "final_label":      final_label,
        "final_confidence": round(final_conf, 1),
        "ml_result":        ml_result,
        "wiki_result":      wiki_result,
        "ai_explanation":   ai_explanation,
        "risk_level":       "HIGH"   if final_label == "FAKE" and final_conf > 70
                            else "MEDIUM" if final_label == "FAKE"
                            else "LOW"
    }