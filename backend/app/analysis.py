import re
from typing import Literal
from urllib.parse import parse_qs, urlsplit

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

MAX_TRANSCRIPT_BYTES = 1_000_000
VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}


def youtube_id(value: str) -> str:
    url = urlsplit(value.strip())
    if (
        url.scheme != "https" or url.hostname not in YOUTUBE_HOSTS
        or url.username is not None or url.password is not None
        or url.port not in (None, 443)
    ):
        raise ValueError("Enter a valid HTTPS YouTube video link.")

    parts = url.path.removesuffix("/").split("/")[1:]
    if url.hostname == "youtu.be":
        candidate = parts[0] if len(parts) == 1 else ""
    elif parts == ["watch"]:
        candidate = parse_qs(url.query).get("v", [""])[0]
    elif len(parts) == 2 and parts[0] in {"shorts", "embed", "live"}:
        candidate = parts[1]
    else:
        candidate = ""

    if not VIDEO_ID.fullmatch(candidate):
        raise ValueError("Enter a valid HTTPS YouTube video link.")
    return candidate


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(default="",max_length=500)
    engine: Literal["local","groq"] = "groq"
    mode: Literal["Quick","Detailed","Beginner","Notes"] = "Quick"
    language: Literal["English","Hindi","Hinglish"] = "English"
    video_url: str = Field(max_length=2048)
    transcript: str = Field(max_length=MAX_TRANSCRIPT_BYTES)

    @field_validator("video_url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        youtube_id(value)
        return value.strip()

    @field_validator("transcript")
    @classmethod
    def validate_transcript(cls, value: str) -> str:
        if len(value.encode("utf-8")) > MAX_TRANSCRIPT_BYTES:
            raise ValueError("Transcript exceeds the 1,000,000-byte limit.")
        if not value.strip() or "\x00" in value:
            raise ValueError("Supply a non-empty plain-text transcript.")
        return value.strip()


class Segment(BaseModel):
    id: int
    start: int | None = None
    text: str


def normalize_transcript(transcript: str) -> list[Segment]:
    segments = []
    timed = "-->" in transcript
    start = None
    for line in transcript.splitlines():
        if timed:
            if "-->" in line:
                match = re.fullmatch(r"\s*(?:(\d+):)?(\d{2}):([0-5]\d)[.,]\d{3}\s*",line.split("-->")[0])
                if not match:
                    from fastapi import HTTPException
                    raise HTTPException(422,"Invalid subtitle start time.")
                h,m,s = match.groups()
                start = int(h or 0)*3600 + int(m)*60 + int(s)
                continue
            if not line.strip():
                start = None
            if start is None:
                continue
            line = re.sub(r"<[^>]+>", "", line)
        words = re.findall(r"\S+", line)
        chunk = []
        length = 0
        for word in words:
            if chunk and length + len(word) + 1 > 600:
                segments.append(Segment(start=start,id=len(segments) + 1, text=" ".join(chunk)))
                chunk = []
                length = 0
            chunk.append(word)
            length += len(word) + 1
        if chunk:
            segments.append(Segment(start=start,id=len(segments) + 1, text=" ".join(chunk)))
    return segments


class Insight(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    text: str = Field(min_length=1, max_length=2500)
    source_ids: list[StrictInt] = Field(min_length=1, max_length=20)


class Summary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    summary: Insight
    takeaways: list[Insight] = Field(min_length=1, max_length=6)


class AnalysisResult(Summary):
    video_id: str
    sampled: bool = False
    segments: list[Segment]
