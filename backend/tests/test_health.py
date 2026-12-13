import unittest

import httpx

from app.main import app


class HealthTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        )
        self.addAsyncCleanup(self.client.aclose)

    async def test_health(self):
        response = await self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    async def test_schema(self):
        response = await self.client.get("/openapi.json")
        self.assertIn("/health", response.json()["paths"])

    async def test_origin_allowlist(self):
        allowed = "http://localhost:5173"
        response = await self.client.get("/health", headers={"Origin": allowed})
        self.assertEqual(response.headers.get("access-control-allow-origin"), allowed)
        response = await self.client.get("/health", headers={"Origin": "https://other.example"})
        self.assertNotIn("access-control-allow-origin", response.headers)
