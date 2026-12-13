import unittest
import httpx
from app.main import app

class WorkspaceTests(unittest.IsolatedAsyncioTestCase):
    async def test_local(self):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as client:
            data = dict(engine="local",video_url="https://youtu.be/rfscVS0vtbw",
                        transcript="WEBVTT\n\n01:12.000 --> 01:15.000\nClouds form.\n\n01:16.000 --> 01:17.000\nRain falls.")
            result = (await client.post("/api/v1/analyses",json=data)).json()
            self.assertEqual([s["start"] for s in result["segments"]],[72,76])
            for question,expected in [("rain",[2]),("pizza",None)]:
                answer = (await client.post("/api/v1/ask",json={**data,"question":question})).json()["answer"]
                self.assertEqual(answer and answer["source_ids"],expected)
            data["transcript"]="1\n00:00:01,000 --> 00:00:05,000\nRain."
            self.assertEqual((await client.post("/api/v1/analyses",json=data)).json()["segments"][0]["start"],1)


    async def test_large_transcript_keeps_late_passages_searchable(self):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            transcript = ("Early workshop discussion covers design principles.\n" * 600
                          + "The final project uses a weather dashboard.")
            self.assertGreater(len(transcript.encode("utf8")), 24_000)
            data = dict(engine="local", video_url="https://youtu.be/rfscVS0vtbw", transcript=transcript)
            response = await client.post("/api/v1/analyses", json=data)
            self.assertEqual(response.status_code, 200)
            last = response.json()["segments"][-1]
            self.assertIn("weather dashboard", last["text"])
            answer = await client.post("/api/v1/ask", json={**data, "question": "weather dashboard"})
            self.assertEqual(answer.json()["answer"]["source_ids"], [last["id"]])

            from app.analysis import normalize_transcript
            from app.retrieval import fit_summary_context
            full = normalize_transcript(transcript)
            sample = fit_summary_context(full)
            self.assertLess(len(sample), len(full))
            self.assertEqual(sample[-1].id, last["id"])
