from __future__ import annotations

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.logger import get_logger

router = APIRouter(tags=["phone:twilio-debug"])
logger = get_logger(__name__)


@router.websocket("/ws/twilio-debug")
async def twilio_debug_ws(websocket: WebSocket) -> None:
    """Debug WebSocket endpoint that simply logs incoming Twilio frames."""

    await websocket.accept()
    logger.info("Twilio WS connected (debug)")

    try:
        while True:
            # Twilio Media Streams send JSON payloads as text frames.
            message = await websocket.receive_text()
            logger.info(
                "Twilio WS frame (debug)",
                extra={
                    "message_prefix": message[:200],
                    "message_length": len(message),
                },
            )
    except WebSocketDisconnect:
        logger.info("Twilio WS disconnected (debug)")

