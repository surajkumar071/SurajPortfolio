import crypto from "node:crypto";

const GITHUB_OWNER = "surajkumar071";
const GITHUB_REPO = "SurajPortfolio";
const GITHUB_BRANCH = "main";
const DATA_FILE_PATH = "suraj-portfolio/src/data/portfolioData.json";
const API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;

// SHA-256 of the owner's secret phrase (overrideable via ANYA_ADMIN_SECRET_HASH env var)
const DEFAULT_SECRET_HASH = "f02dd8bcf631c582ac92fdbd7d73eaaa5e9334f5f42642b0be5da61fc9f1d7f2";

function verifySecret(secret) {
  if (typeof secret !== "string" || !secret) return false;
  if (process.env.ANYA_ADMIN_SECRET) {
    const a = Buffer.from(secret);
    const b = Buffer.from(process.env.ANYA_ADMIN_SECRET);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const expected = process.env.ANYA_ADMIN_SECRET_HASH || DEFAULT_SECRET_HASH;
  const actual = crypto.createHash("sha256").update(secret).digest("hex");
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function ghFetch(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub API error (${res.status})`;
    try {
      const err = await res.json();
      if (err?.message) msg = err.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const { action, secret, data, pendingFiles = [], commitMessage } = req.body || {};

  if (!verifySecret(secret)) {
    return res.status(401).json({ ok: false, error: "Invalid secret word." });
  }

  if (action === "verify") {
    return res.status(200).json({ ok: true, hasServerToken: Boolean(process.env.GITHUB_TOKEN) });
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    return res.status(500).json({
      ok: false,
      error: "GITHUB_TOKEN is not set in Vercel Environment Variables.",
    });
  }

  try {
    if (action === "get") {
      const file = await ghFetch(
        `${API_BASE}/contents/${DATA_FILE_PATH}?ref=${GITHUB_BRANCH}&t=${Date.now()}`,
        token
      );
      const jsonText = Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
      return res.status(200).json({ ok: true, data: JSON.parse(jsonText) });
    }

    if (action === "publish") {
      if (!data || typeof data !== "object") {
        return res.status(400).json({ ok: false, error: "Missing portfolio data." });
      }

      const ref = await ghFetch(`${API_BASE}/git/ref/heads/${GITHUB_BRANCH}`, token);
      const latestCommitSha = ref.object.sha;
      const latestCommit = await ghFetch(`${API_BASE}/git/commits/${latestCommitSha}`, token);
      const baseTreeSha = latestCommit.tree.sha;

      const treeEntries = [];
      const jsonBase64 = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, "utf8").toString("base64");
      const jsonBlob = await ghFetch(`${API_BASE}/git/blobs`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: jsonBase64, encoding: "base64" }),
      });
      treeEntries.push({ path: DATA_FILE_PATH, mode: "100644", type: "blob", sha: jsonBlob.sha });

      for (const item of pendingFiles) {
        if (!item?.repoPath || !item?.base64) continue;
        const blob = await ghFetch(`${API_BASE}/git/blobs`, token, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: item.base64, encoding: "base64" }),
        });
        treeEntries.push({ path: item.repoPath, mode: "100644", type: "blob", sha: blob.sha });
      }

      const newTree = await ghFetch(`${API_BASE}/git/trees`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
      });

      const newCommit = await ghFetch(`${API_BASE}/git/commits`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: commitMessage || "chore(anya-admin): update portfolio",
          tree: newTree.sha,
          parents: [latestCommitSha],
        }),
      });

      await ghFetch(`${API_BASE}/git/refs/heads/${GITHUB_BRANCH}`, token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      });

      return res.status(200).json({
        ok: true,
        commitSha: newCommit.sha,
        commitUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/commit/${newCommit.sha}`,
      });
    }

    return res.status(400).json({ ok: false, error: "Unknown action." });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Server error" });
  }
}
