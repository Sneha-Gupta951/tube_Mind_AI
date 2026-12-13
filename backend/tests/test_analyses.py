import json
import unittest

import httpx

from app.analysis import MAX_TRANSCRIPT_BYTES, normalize_transcript
from app.groq_adapter import GroqProvider, get_provider
from app.main import app

URL = "https://youtu.be/rfscVS0vtbw"
FIXTURES = (
    "Water evaporates when heated.\nWater vapor cools and condenses into droplets.",
    "Seedlings grow toward a window.\nThis response to light is called phototropism.",
)


def completion(text, source_id=1):
    insight = {"text": text, "source_ids": [source_id]}
    return httpx.Response(200, json={
        "choices": [{"finish_reason": "stop", "message": {"content": json.dumps({
            "summary": insight, "takeaways": [insight],
        })}}],
    })


class AnalysisTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.requests = []

        def respond(request):
            self.requests.append(request)
            segments = json.loads(json.loads(request.content)["messages"][1]["content"])
            return completion(segments[0]["text"])

        self.mock = respond
        app.dependency_overrides[get_provider] = lambda: GroqProvider(
            "test-key", "test-model", httpx.MockTransport(self.mock)
        )
        self.addCleanup(app.dependency_overrides.pop, get_provider)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://testserver")
        self.addAsyncCleanup(self.client.aclose)

    async def submit(self, transcript=FIXTURES[0], url=URL):
        return await self.client.post("/api/v1/analyses", json={"video_url": url, "transcript": transcript})

    async def test_two_distinct_grounded_results(self):
        summaries = []
        for fixture in FIXTURES:
            response = await self.submit(fixture)
            self.assertEqual(response.status_code, 200)
            result = response.json()
            self.assertEqual(result["video_id"], "rfscVS0vtbw")
            self.assertEqual(result["segments"], [
                {"id": index, "text": line} for index, line in enumerate(fixture.splitlines(), 1)
            ])
            self.assertEqual(result["summary"]["source_ids"], [1])
            self.assertEqual(result["summary"]["text"], result["segments"][0]["text"])
            summaries.append(result["summary"]["text"])
        self.assertNotEqual(*summaries)

    async def test_bad_inputs_never_reach_provider(self):
        for transcript, url in [
            ("   ", URL), ("x" * (MAX_TRANSCRIPT_BYTES + 1), URL),
            ("é" * (MAX_TRANSCRIPT_BYTES // 2 + 1), URL),
            ("plain\x00text", URL), (FIXTURES[0], "https://youtube.com.example/watch?v=rfscVS0vtbw"),
        ]:
            with self.subTest(size=len(transcript), url=url):
                response = await self.submit(transcript, url)
                self.assertEqual(response.status_code, 422)
                self.assertNotIn("input", response.text)
        self.assertEqual(self.requests, [])

    async def test_citations_must_reference_existing_segments(self):
        self.mock = lambda _: completion("Unknown source", 999)
        response = await self.submit()
        self.assertEqual(response.status_code, 502)
        self.assertIn("outside this transcript", response.json()["detail"])

    async def test_provider_failure_responses(self):
        def timeout(request):
            raise httpx.ReadTimeout("private provider detail", request=request)

        for mock, status in [
            (timeout, 504),
            (lambda _: httpx.Response(429, headers={"Retry-After": "15"}), 429),
            (lambda _: httpx.Response(403), 503),
            (lambda _: httpx.Response(500, text="private provider detail"), 502),
            (lambda _: httpx.Response(200, json={"choices": []}), 502),
            (lambda _: completion("Invalid citation type", "1"), 502),
        ]:
            with self.subTest(status=status):
                self.mock = mock
                response = await self.submit()
                self.assertEqual(response.status_code, status)
                self.assertNotIn("private provider detail", response.text)
                if status == 429:
                    self.assertEqual(response.headers["Retry-After"], "15")

    async def test_missing_provider_configuration(self):
        app.dependency_overrides[get_provider] = lambda: GroqProvider("", "")
        self.assertEqual((await self.submit()).status_code, 503)

    async def test_cors_preflight(self):
        response = await self.client.options("/api/v1/analyses", headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        })
        self.assertEqual(response.status_code, 200)
        self.assertIn("POST", response.headers["Access-Control-Allow-Methods"])


class TranscriptTests(unittest.TestCase):
    def test_normalization_preserves_all_words_and_sequential_ids(self):
        original = "  First   sentence.\r\n\r\n" + "another word " * 100
        segments = normalize_transcript(original)
        self.assertEqual([segment.id for segment in segments], list(range(1, len(segments) + 1)))
        self.assertEqual(" ".join(segment.text for segment in segments), " ".join(original.split()))
