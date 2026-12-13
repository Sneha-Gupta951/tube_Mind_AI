import logging
import os
import re
import time

import requests

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from requests import Session, RequestException
from youtube_transcript_api import YouTubeTranscriptApi, CouldNotRetrieveTranscript
from youtube_transcript_api import (
    RequestBlocked, TranscriptsDisabled, NoTranscriptFound, VideoUnavailable,
    VideoUnplayable, AgeRestricted, PoTokenRequired,
)
from youtube_transcript_api.formatters import WebVTTFormatter

from ..analysis import youtube_id, MAX_TRANSCRIPT_BYTES

router = APIRouter(prefix="/api/v1")


class CaptionRequest(BaseModel):
    video_url: str = Field(max_length=2048)


class TimedSession(Session):
    def request(self, method, url, **kwargs):
        kwargs["timeout"] = (4, 10)
        return super().request(method, url, **kwargs)


def _timestamp(ms):
    seconds, millis = divmod(ms, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{seconds:02}.{millis:03}"


def _supadata(video_id, key):
    endpoint = "https://api.supadata.ai/v1/transcript"
    params = {"url": f"https://youtu.be/{video_id}", "mode": "native", "text": "false"}
    deadline = time.monotonic() + 17
    url = endpoint
    try:
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise HTTPException(424, "Caption processing is taking longer than expected. Try again later.")
            response = requests.get(url, params=params, headers={"x-api-key": key},
                                    timeout=min(remaining, 10), allow_redirects=False)
            if response.status_code in (206, 404):
                raise HTTPException(404, "No captions found.")
            if response.status_code not in (200, 202):
                logging.getLogger(__name__).warning("Supadata HTTP %s", response.status_code)
                raise HTTPException(424, "Caption provider unavailable. Please try again later.")
            data = response.json()
            if not isinstance(data, dict) or data.get("status") == "failed":
                raise ValueError()
            if response.status_code == 202 or data.get("status") in ("queued", "active"):
                if params:
                    job = data["jobId"]
                    if not re.fullmatch(r"[a-zA-Z0-9_-]+", job):
                        raise ValueError()
                    url = f"{endpoint}/{job}"
                    params = None
                time.sleep(1)
                continue
            break

        chunks = data["content"]
        if not isinstance(chunks, list):
            raise ValueError()
        lines = ["WEBVTT"]
        size = 6
        for chunk in chunks:
            text = " ".join(chunk["text"].split()).replace("-->", "→")
            if not text:
                continue
            start = int(chunk["offset"])
            duration = int(chunk["duration"])
            if start < 0 or duration < 0:
                raise ValueError()
            cue = f"{_timestamp(start)} --> {_timestamp(start + max(1, duration))}\n{text}"
            size += 2 + len(cue.encode("utf8"))
            if size > MAX_TRANSCRIPT_BYTES:
                raise HTTPException(413, "Captions exceed the size limit.")
            lines.append(cue)
        if len(lines) == 1:
            raise HTTPException(404, "No captions found.")
        return {"transcript": "\n\n".join(lines), "language": data.get("lang") or "und"}
    except (RequestException, ValueError, KeyError, TypeError, AttributeError, OverflowError) as exc:
        logging.getLogger(__name__).warning("Supadata failure: %s", type(exc).__name__)
        raise HTTPException(424, "Unable to retrieve timed captions. Please try again later.") from None


@router.post("/captions")
def captions(data: CaptionRequest):
    try:
        video_id = youtube_id(data.video_url)
    except ValueError:
        raise HTTPException(422, "Enter a valid HTTPS YouTube link.") from None
    try:
        with TimedSession() as session:
            tracks = list(YouTubeTranscriptApi(http_client=session).list(video_id))
            tracks.sort(key=lambda t: (
                t.language_code.split("-")[0] not in ("hi", "en"), t.is_generated
            ))
            last_error = None
            for track in tracks[:3]:
                try:
                    fetched = track.fetch()
                    if len(fetched):
                        text = WebVTTFormatter().format_transcript(fetched)
                        break
                except RequestBlocked:
                    raise
                except (CouldNotRetrieveTranscript, RequestException, ValueError, KeyError) as exc:
                    last_error = exc
            else:
                if last_error is not None:
                    raise last_error
                raise HTTPException(404, "No captions found.")
    except (CouldNotRetrieveTranscript, RequestException, ValueError, KeyError) as exc:
        logging.getLogger(__name__).warning("YouTube caption failure: %s", type(exc).__name__)
        if isinstance(exc, (TranscriptsDisabled, NoTranscriptFound)):
            raise HTTPException(404, "No captions found.") from None
        if isinstance(exc, (VideoUnavailable, VideoUnplayable, AgeRestricted)):
            raise HTTPException(410, "YouTube could not open this video. Check that it is public and unrestricted.") from None
        if isinstance(exc, (RequestBlocked, PoTokenRequired)):
            key = os.getenv("SUPADATA_API_KEY", "").strip()
            if key:
                return _supadata(video_id, key)
            raise HTTPException(424, "YouTube refused caption access from the server. Please try again later.") from None
        raise HTTPException(502, "YouTube caption retrieval failed.") from None
    if len(text.encode("utf8")) > MAX_TRANSCRIPT_BYTES:
        raise HTTPException(413, "Captions exceed 1,000,000 bytes. Paste a shorter excerpt.")
    return {"transcript": text, "language": track.language_code}
