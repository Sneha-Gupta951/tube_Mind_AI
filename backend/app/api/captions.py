from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from requests import Session, RequestException
from youtube_transcript_api import YouTubeTranscriptApi, CouldNotRetrieveTranscript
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
            if not tracks:
                raise HTTPException(404, "No captions found. Paste or upload a transcript.")
            track = min(tracks, key=lambda t: (t.language_code.split("-")[0] not in ("hi","en"), t.is_generated))
            fetched = track.fetch()
            if not len(fetched):
                raise HTTPException(404, "Empty captions. Paste or upload a transcript.")
            text = WebVTTFormatter().format_transcript(fetched)
    except (CouldNotRetrieveTranscript, RequestException, ValueError, KeyError):
        raise HTTPException(502, "YouTube captions unavailable. Paste or upload a transcript.") from None
    if len(text.encode("utf8")) > MAX_TRANSCRIPT_BYTES:
        raise HTTPException(413, "Captions exceed 1,000,000 bytes. Paste a shorter excerpt.")
    return {"transcript": text, "language": track.language_code}
