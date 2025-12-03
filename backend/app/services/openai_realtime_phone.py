from __future__ import annotations

import asyncio
import contextlib
import json
from typing import Optional

import websockets
from fastapi import WebSocket, WebSocketDisconnect
from websockets.client import WebSocketClientProtocol
from websockets.exceptions import ConnectionClosed, ConnectionClosedError, ConnectionClosedOK

from app.config import get_settings
from app.logger import get_logger
logger = get_logger(__name__)

TWILIO_COMMIT_FRAMES = 20


class PhoneRealtimeBridge:
    """
    Bridge between a Twilio Media Stream WebSocket and the OpenAI Realtime API.

    Responsibilities:
      - Reads Twilio JSON frames (start/media/stop).
      - Feeds audio into OpenAI via input_audio_buffer.append + commit.
      - Streams OpenAI response.audio.delta events back to Twilio callers.
    """

    def __init__(
        self,
        call_id: str,
        system_prompt: Optional[str] = None,
        business_id: Optional[int] = None,
        phone_agent_config_id: Optional[int] = None,
    ) -> None:
        self.call_id = call_id
        self.system_prompt = system_prompt
        self.business_id = business_id
        self.phone_agent_config_id = phone_agent_config_id
        self.settings = get_settings()
        self.model = self.settings.OPENAI_REALTIME_MODEL or "gpt-4o-realtime-preview-2024-06-19"
        self.stream_sid: Optional[str] = None
        self._twilio_closed = asyncio.Event()
        self._openai_closed = asyncio.Event()
        self._frames_since_commit = 0

    async def run(self, twilio_ws: WebSocket) -> None:
        """
        Main entrypoint invoked by the FastAPI router.
        """
        openai_ws: Optional[WebSocketClientProtocol] = None

        try:
            openai_ws = await self._connect_openai()
            await self._send_initial_session_update(openai_ws)
            await self._send_initial_greeting(openai_ws)

            task_twilio = asyncio.create_task(
                self._run_twilio_to_openai(twilio_ws, openai_ws),
                name=f"twilio_to_openai_{self.call_id}",
            )
            task_openai = asyncio.create_task(
                self._run_openai_to_twilio(twilio_ws, openai_ws),
                name=f"openai_to_twilio_{self.call_id}",
            )

            done, pending = await asyncio.wait(
                {task_twilio, task_openai},
                return_when=asyncio.FIRST_COMPLETED,
            )

            for task in pending:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task

            for task in done:
                exc = task.exception()
                if exc:
                    raise exc

        except Exception:
            logger.exception("PhoneRealtimeBridge crashed", extra={"call_id": self.call_id})
        finally:
            if openai_ws is not None and not openai_ws.closed:
                with contextlib.suppress(Exception):
                    await openai_ws.send(json.dumps({"type": "session.close"}))
                    await openai_ws.close()

            self._twilio_closed.set()
            self._openai_closed.set()
            logger.info("PhoneRealtimeBridge stopped", extra={"call_id": self.call_id})

    async def _connect_openai(self) -> WebSocketClientProtocol:
        """
        Connect to the OpenAI Realtime WebSocket endpoint.
        """
        api_key = self.settings.OPENAI_API_KEY
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        model = self.model
        uri = f"wss://api.openai.com/v1/realtime?model={model}"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "OpenAI-Beta": "realtime=v1",
        }

        logger.info(
            "Connecting to OpenAI Realtime",
            extra={"call_id": self.call_id, "model": model},
        )

        ws = await websockets.connect(uri, extra_headers=headers, max_size=None)

        logger.info("Connected to OpenAI Realtime", extra={"call_id": self.call_id})
        return ws

    async def _send_initial_session_update(self, openai_ws: WebSocketClientProtocol) -> None:
        """
        Configure the OpenAI session with the system prompt and audio settings.
        """
        english_wrapper = (
            "You are an AI phone agent for a small local business.\n"
            "- You must ALWAYS speak in clear, friendly American English.\n"
            "- Do NOT speak Spanish or any other language under any circumstance.\n"
            "- If the caller speaks another language or asks you to speak another language,\n"
            "  politely explain that you can only continue in English.\n"
            "- Keep responses concise and conversational (1–3 sentences).\n"
        )

        if self.system_prompt:
            instructions = f"{english_wrapper}\n\n{self.system_prompt}"
        else:
            instructions = english_wrapper

        event = {
            "type": "session.update",
            "session": {
                "model": self.model,
                "instructions": instructions,
                "voice": "alloy",
                "input_audio_format": "g711_ulaw",
                "output_audio_format": "g711_ulaw",
                "input_audio_transcription": {
                    "model": "gpt-4o-mini-transcribe",
                    "language": "en",
                },
            },
        }

        await openai_ws.send(json.dumps(event))
        logger.info(
            "Sent OpenAI session.update",
            extra={
                "call_id": self.call_id,
                "business_id": self.business_id,
                "phone_agent_config_id": self.phone_agent_config_id,
                "has_system_prompt": bool(self.system_prompt),
            },
        )

    async def _send_initial_greeting(self, openai_ws: WebSocketClientProtocol) -> None:
        """
        Prompt the model to greet the caller immediately.
        """
        event = {
            "type": "response.create",
            "response": {
                "instructions": (
                    "The caller has just been connected.\n"
                    "Greet them using the business greeting, but speak ONLY in American English.\n"
                    "If you detect another language, briefly apologize and continue in English.\n"
                    "Then ask how you can help with questions or orders."
                )
            },
        }
        await openai_ws.send(json.dumps(event))
        logger.info(
            "Sent OpenAI greeting prompt",
            extra={
                "call_id": self.call_id,
                "business_id": self.business_id,
                "phone_agent_config_id": self.phone_agent_config_id,
            },
        )

    async def _run_twilio_to_openai(
        self,
        twilio_ws: WebSocket,
        openai_ws: WebSocketClientProtocol,
    ) -> None:
        """
        Read Twilio frames, convert audio, and forward to OpenAI.
        """
        logger.info("Twilio -> OpenAI loop started", extra={"call_id": self.call_id})
        try:
            while True:
                try:
                    raw_message = await twilio_ws.receive_text()
                except WebSocketDisconnect:
                    logger.info("Twilio WS closed by client", extra={"call_id": self.call_id})
                    break

                try:
                    payload = json.loads(raw_message)
                except json.JSONDecodeError:
                    logger.warning("Invalid JSON from Twilio", extra={"call_id": self.call_id})
                    continue

                event_type = payload.get("event")

                if event_type == "connected":
                    logger.info("Twilio stream connected", extra={"call_id": self.call_id})
                    continue

                if event_type == "start":
                    start_meta = payload.get("start", {})
                    self.stream_sid = start_meta.get("streamSid") or payload.get("streamSid")
                    logger.info(
                        "Twilio stream started",
                        extra={
                            "call_id": self.call_id,
                            "stream_sid": self.stream_sid,
                            "call_sid": start_meta.get("callSid"),
                        },
                    )
                    continue

                if event_type == "media":
                    media_payload = (payload.get("media") or {}).get("payload")
                    if not media_payload:
                        continue

                    await openai_ws.send(
                        json.dumps(
                            {
                                "type": "input_audio_buffer.append",
                                "audio": media_payload,
                            }
                        )
                    )

                    self._frames_since_commit += 1
                    if self._frames_since_commit >= TWILIO_COMMIT_FRAMES:
                        await self._commit_and_request_response(openai_ws)
                        self._frames_since_commit = 0
                    continue

                if event_type == "stop":
                    logger.info("Twilio stream stopped", extra={"call_id": self.call_id})
                    await self._commit_and_request_response(openai_ws)
                    break

                logger.debug(
                    "Unhandled Twilio event",
                    extra={"call_id": self.call_id, "event": event_type},
                )
        except Exception:
            logger.exception("Twilio -> OpenAI loop error", extra={"call_id": self.call_id})
        finally:
            self._twilio_closed.set()
            logger.info("Twilio -> OpenAI loop finished", extra={"call_id": self.call_id})

    async def _run_openai_to_twilio(
        self,
        twilio_ws: WebSocket,
        openai_ws: WebSocketClientProtocol,
    ) -> None:
        """
        Stream OpenAI response audio back to Twilio.
        """
        logger.info("OpenAI -> Twilio loop started", extra={"call_id": self.call_id})
        try:
            async for raw_message in openai_ws:
                if isinstance(raw_message, bytes):
                    raw_message = raw_message.decode("utf-8")

                try:
                    payload = json.loads(raw_message)
                except json.JSONDecodeError:
                    logger.debug("Non-JSON OpenAI frame", extra={"call_id": self.call_id})
                    continue

                event_type = payload.get("type")

                if event_type == "response.audio.delta":
                    delta_b64 = payload.get("delta")
                    if not delta_b64 or not self.stream_sid:
                        continue

                    twilio_message = {
                        "event": "media",
                        "streamSid": self.stream_sid,
                        "media": {"payload": delta_b64},
                    }
                    try:
                        await twilio_ws.send_text(json.dumps(twilio_message))
                    except WebSocketDisconnect:
                        logger.info("Twilio WS disconnected while sending", extra={"call_id": self.call_id})
                        break

                    logger.debug(
                        "Sent audio delta to Twilio",
                        extra={"call_id": self.call_id, "bytes": len(delta_b64)},
                    )
                    continue

                if event_type in {"response.completed", "response.stop"}:
                    logger.info("OpenAI response completed", extra={"call_id": self.call_id})
                    continue

                logger.debug(
                    "Unhandled OpenAI event",
                    extra={"call_id": self.call_id, "event_type": event_type},
                )
        except (ConnectionClosed, ConnectionClosedError, ConnectionClosedOK):
            logger.info("OpenAI WS closed", extra={"call_id": self.call_id})
        except Exception:
            logger.exception("OpenAI -> Twilio loop error", extra={"call_id": self.call_id})
        finally:
            self._openai_closed.set()
            logger.info("OpenAI -> Twilio loop finished", extra={"call_id": self.call_id})

    async def _commit_and_request_response(self, openai_ws: WebSocketClientProtocol) -> None:
        """
        Commit buffered audio and prompt the model for a response.
        """
        commit = {"type": "input_audio_buffer.commit"}
        await openai_ws.send(json.dumps(commit))
        response_create = {
            "type": "response.create",
            "response": {
                "modalities": ["audio"],
                "instructions": "Continue assisting the caller verbally.",
            },
        }
        await openai_ws.send(json.dumps(response_create))

