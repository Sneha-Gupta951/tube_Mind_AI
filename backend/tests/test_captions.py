import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException
from youtube_transcript_api import IpBlocked, TranscriptsDisabled, VideoUnavailable
from app.api.captions import captions, CaptionRequest


@patch("app.api.captions.YouTubeTranscriptApi")
class CaptionTests(unittest.TestCase):
    request = CaptionRequest(video_url="https://youtu.be/RfoCuO3-wlM")

    def test_classification(self, api):
        for kind, status in [(IpBlocked, 424), (TranscriptsDisabled, 404),
                             (VideoUnavailable, 410), (ValueError, 502)]:
            api.return_value.list.side_effect = kind("RfoCuO3-wlM")
            with self.assertRaises(HTTPException) as error:
                captions(self.request)
            self.assertEqual(error.exception.status_code, status)

    def test_other_track(self, api):
        first = Mock(language_code="en", is_generated=False)
        second = Mock(language_code="hi", is_generated=True)
        first.fetch.side_effect = ValueError()
        second.fetch.return_value = ["caption"]
        api.return_value.list.return_value = [first, second]
        with patch("app.api.captions.WebVTTFormatter") as fmt:
            fmt.return_value.format_transcript.return_value = "WEBVTT test"
            self.assertEqual(captions(self.request)["language"], "hi")
        first.fetch.side_effect = IpBlocked("RfoCuO3-wlM")
        with self.assertRaises(HTTPException) as error:
            captions(self.request)
        self.assertEqual(error.exception.status_code, 424)
        second.fetch.assert_called_once()
