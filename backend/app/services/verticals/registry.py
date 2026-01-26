from __future__ import annotations

from app.logger import get_logger
from app.services.verticals.base import VerticalProfile
from app.services.verticals.plumber import PlumberProfile
from app.services.verticals.restaurant import RestaurantProfile

logger = get_logger(__name__)


def get_vertical_profile(vertical_type: str) -> VerticalProfile:
    normalized = (vertical_type or "").strip().lower()

    if normalized in {"plumber", "hvac", "electrician"}:
        return PlumberProfile(vertical_type=normalized or "plumber")

    if not normalized or normalized in {"restaurant", "barber"}:
        return RestaurantProfile()

    logger.warning("Unknown vertical_type; defaulting to restaurant", extra={"vertical_type": vertical_type})
    return RestaurantProfile()
