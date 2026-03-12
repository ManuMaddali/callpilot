import type { NextApiRequest, NextApiResponse } from "next";

// Server-side proxy — no CORS needed since this runs on Vercel's server
const BACKEND = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }

  try {
    const upstream = await fetch(`${BACKEND}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err) {
    console.error("[reset-password proxy]", err);
    return res.status(502).json({ detail: "Could not reach backend." });
  }
}
