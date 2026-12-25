export const GITHUB_OWNER = "surajkumar071";
export const GITHUB_REPO = "SurajPortfolio";
export const GITHUB_BRANCH = "main";
export const DATA_FILE_PATH = "suraj-portfolio/src/data/portfolioData.json";
export const PUBLIC_DIR_PATH = "suraj-portfolio/public";

const API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function ghFetch(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...authHeaders(token),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `GitHub API error (${res.status})`;
    try {
      const err = await res.json();
      if (err?.message) message = err.message;
    } catch {
      // ignore non-json body
    }
    throw new Error(message);
  }

  return res.json();
}

export async function verifyGitHubToken(token) {
  const repo = await ghFetch(API_BASE, token);
  return {
    fullName: repo.full_name,
    canPush: Boolean(repo.permissions?.push),
    defaultBranch: repo.default_branch,
  };
}

export async function fetchLatestPortfolioData(token) {
  const file = await ghFetch(
    `${API_BASE}/contents/${DATA_FILE_PATH}?ref=${GITHUB_BRANCH}&t=${Date.now()}`,
    token
  );
  const binary = atob(file.content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const jsonText = new TextDecoder().decode(bytes);
  return JSON.parse(jsonText);
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Commits portfolioData.json + any uploaded binary files (images/PDFs)
 * in a single atomic commit on main, triggering one Vercel deployment.
 */
export async function publishToGitHub({
  token,
  data,
  pendingFiles = [],
  commitMessage = "chore(portfolio): update content from mobile admin",
}) {
  // 1. Get current HEAD commit & tree on main
  const ref = await ghFetch(`${API_BASE}/git/ref/heads/${GITHUB_BRANCH}`, token);
  const latestCommitSha = ref.object.sha;
  const latestCommit = await ghFetch(`${API_BASE}/git/commits/${latestCommitSha}`, token);
  const baseTreeSha = latestCommit.tree.sha;

  // 2. Create blobs for portfolioData.json and each uploaded file
  const treeEntries = [];

  const jsonContent = `${JSON.stringify(data, null, 2)}\n`;
  const jsonBlob = await ghFetch(`${API_BASE}/git/blobs`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: utf8ToBase64(jsonContent),
      encoding: "base64",
    }),
  });
  treeEntries.push({
    path: DATA_FILE_PATH,
    mode: "100644",
    type: "blob",
    sha: jsonBlob.sha,
  });

  for (const item of pendingFiles) {
    const blob = await ghFetch(`${API_BASE}/git/blobs`, token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: item.base64,
        encoding: "base64",
      }),
    });
    treeEntries.push({
      path: item.repoPath,
      mode: "100644",
      type: "blob",
      sha: blob.sha,
    });
  }

  // 3. Create new tree & commit, then fast-forward main
  const newTree = await ghFetch(`${API_BASE}/git/trees`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });

  const newCommit = await ghFetch(`${API_BASE}/git/commits`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: commitMessage,
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  await ghFetch(`${API_BASE}/git/refs/heads/${GITHUB_BRANCH}`, token, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sha: newCommit.sha,
      force: false,
    }),
  });

  return {
    commitSha: newCommit.sha,
    commitUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/commit/${newCommit.sha}`,
  };
}
