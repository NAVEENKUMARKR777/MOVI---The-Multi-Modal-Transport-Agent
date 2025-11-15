from __future__ import annotations

import io
from typing import Optional

from PIL import Image

try:
    import pytesseract
except ImportError:  # pragma: no cover
    pytesseract = None  # type: ignore


KNOWN_TRIPS = [
    "Bulk - 00:01",
    "Path Path - 00:02",
    "Path Path - 00:10",
    "Geoone - 00:59",
    "AVX - 05:15",
    "NoShow - BTS - 13:00",
]


def extract_trip_from_image(file_bytes: bytes, filename: str | None = None) -> Optional[str]:
    """
    Extracts trip name from screenshot.
    
    The selected trip appears in the detail panel on the right side of the dashboard.
    This function prioritizes trips that appear multiple times (in both list and detail panel).
    """
    if pytesseract is None:
        return None

    image = Image.open(io.BytesIO(file_bytes)).convert("RGB")
    text = pytesseract.image_to_string(image)
    text_lower = text.lower()
    
    # Sort trips by length (longest first) to match more specific names first
    sorted_trips = sorted(KNOWN_TRIPS, key=len, reverse=True)
    
    # Score each trip match - prefer more specific/longer matches
    best_match = None
    best_score = 0
    
    for trip in sorted_trips:
        trip_lower = trip.lower()
        score = 0
        
        # Count how many times the trip name appears (selected trip appears in both list and detail panel)
        occurrences = text_lower.count(trip_lower)
        if occurrences > 0:
            # If it appears multiple times, it's likely the selected trip
            score = occurrences * 50 + len(trip) * 2
        
        # Check for key parts of the trip name
        trip_parts = [part.strip() for part in trip_lower.replace("-", " ").split() if len(part.strip()) > 1]
        matches = sum(1 for part in trip_parts if part in text_lower)
        
        # If multiple parts match, boost the score
        if matches >= 2:
            score = max(score, matches * 10 + len(trip))
        
        # Bonus: Check if trip name appears near detail panel keywords (Duration, Planned capacity, etc.)
        # The detail panel shows the selected trip
        detail_keywords = ["duration", "planned capacity", "manage vehicles", "manage bookings"]
        if any(keyword in text_lower for keyword in detail_keywords):
            # If we find detail panel keywords, prioritize trips that appear near them
            # (This is a heuristic - in practice, OCR might not preserve spatial info perfectly)
            if trip_lower in text_lower:
                score += 20
        
        if score > best_score:
            best_score = score
            best_match = trip
    
    return best_match if best_score > 0 else None
