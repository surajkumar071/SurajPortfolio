const ALLOWED_HOSTS = new Set([
  "krschoolbth.com",
  "www.krschoolbth.com",
  "snscollege.ac.in",
  "www.snscollege.ac.in",
  "vgu.ac.in",
  "www.vgu.ac.in",
]);

function extractMeta(html) {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  return {
    title: titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "",
    description: descMatch ? descMatch[1].replace(/\s+/g, " ").trim() : "",
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const rawUrl = req.query?.url;
  if (!rawUrl || typeof rawUrl !== "string") {
    return res.status(400).json({ ok: false, error: "Missing url" });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ ok: false, error: "Invalid url" });
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    return res.status(403).json({ ok: false, error: "Host not allowed" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PortfolioBot/1.0)" },
    });
    if (!response.ok) {
      return res.status(502).json({ ok: false, error: `Upstream ${response.status}` });
    }
    const html = await response.text();
    const meta = extractMeta(html);
    return res.status(200).json({ ok: true, ...meta });
  } catch (err) {
    return res.status(502).json({ ok: false, error: err.message || "Fetch failed" });
  } finally {
    clearTimeout(timer);
  }
}
