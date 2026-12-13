import logging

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
            raise HTTPException(424, "YouTube refused caption access from the server. Please try again later.") from None
        raise HTTPException(502, "YouTube caption retrieval failed.") from None
    if len(text.encode("utf8")) > MAX_TRANSCRIPT_BYTES:
        raise HTTPException(413, "Captions exceed 1,000,000 bytes. Paste a shorter excerpt.")
    return {"transcript": text, "language": track.language_code}
