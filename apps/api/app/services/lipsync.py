import re
from typing import Any

VOWELS = {"a":"A","á":"A","ã":"A","â":"A","e":"E","é":"E","ê":"E","i":"I","o":"O","ó":"O","ô":"O","õ":"O","u":"U"}
def build_viseme_timeline(text: str, duration_seconds: float) -> list[dict[str, Any]]:
    """Approximate mouth-shape cues from text timing; not phoneme-aligned."""
    words = re.findall(r"[\wÀ-ÿ]+", text.lower())
    if not words or duration_seconds <= 0: return []
    total = sum(max(len(word),1) for word in words)
    cursor = 0.0
    cues = []
    for word in words:
        span = duration_seconds * max(len(word),1) / total
        step = span / max(len(word),1)
        for index, char in enumerate(word):
            viseme = VOWELS.get(char, "REST")
            if viseme != "REST":
                cues.append({"time": round(cursor + index*step,3),"viseme":viseme,"duration":round(max(step,0.06),3)})
        cursor += span
    return cues
