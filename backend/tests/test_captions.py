import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException
from youtube_transcript_api import IpBlocked, TranscriptsDisabled, VideoUnavailable
from app.api.captions import captions, CaptionRequest


@patch.dict("os.environ", {"SUPADATA_API_KEY": ""})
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

    @patch.dict("os.environ", {"SUPADATA_API_KEY": "test-only"})
    @patch("app.api.captions.time.sleep")
    @patch("app.api.captions.requests.get")
    def test_blocked_fallback(self, get, sleep, api):
        api.return_value.list.side_effect = IpBlocked("RfoCuO3-wlM")
        start, pending, result = Mock(status_code=202), Mock(status_code=200), Mock(status_code=200)
        start.json.return_value = {"jobId": "abc-123"}
        pending.json.return_value = {"status": "active"}
        result.json.return_value = {"lang": "hi", "content": [
            {"offset": 61500, "duration": 1300, "text": "Testing captions"}]}
        get.side_effect = [start, pending, result]
        data = captions(self.request)
        self.assertIn("00:01:01.500 --> 00:01:02.800", data["transcript"])
        self.assertEqual(data["language"], "hi")
        self.assertEqual(get.call_args_list[0].kwargs["params"]["mode"], "native")
        self.assertTrue(get.call_args.args[0].endswith("/abc-123"))

    @patch.dict("os.environ", {"SUPADATA_API_KEY": "test-only"})
    @patch("app.api.captions.requests.get")
    def test_provider_errors(self, get, api):
        api.return_value.list.side_effect = IpBlocked("RfoCuO3-wlM")
        for status, expected in [(401, 424), (206, 404), (429, 424)]:
            get.return_value.status_code = status
            with self.assertRaises(HTTPException) as error:
                captions(self.request)
            self.assertEqual(error.exception.status_code, expected)
