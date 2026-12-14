import os
import unittest
from unittest.mock import patch

from app.api.analyses import retrieve_for_chat
from app.analysis import AnalysisRequest, normalize_transcript


class RenderChatTests(unittest.TestCase):
    @patch.dict(os.environ, {"RENDER": "true"})
    @patch.dict("sys.modules", {"app.semantic": None})
    def test_render_never_loads_encoder(self):
        text = "WEBVTT\n\n00:01.000 --> 00:04.000\nAI tools.\n\n01:00.000 --> 01:03.000\nStart DSA with arrays."
        data = AnalysisRequest(video_url="https://youtu.be/RfoCuO3-wlM", transcript=text)
        segments = normalize_transcript(text)
        for question, expected in [("what is ai", 1), ("how to start dsa", 60)]:
            data.question = question
            self.assertIn(expected, [s.start for s in retrieve_for_chat(data, segments)])
        data.question = "unrelated"
        data.engine = "local"
        self.assertEqual(retrieve_for_chat(data, segments), [])
        data.engine = "groq"
        self.assertEqual(retrieve_for_chat(data, segments), segments)
