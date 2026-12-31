/**
 * =============================================================================
 * COEUR LOGISTICS — Serverless Discord Bot (Cloudflare Workers, $0/month)
 * =============================================================================
 * Zero dependencies! Uses Cloudflare's native Web Crypto Ed25519 verification.
 *
 * Slash Commands:
 *   /ping       -> Confirm bot is online
 *   /site       -> Get live Coeur Logistics Customer + Staff links (with buttons)
 *   /status     -> Check latest GitHub Actions build status & last commit
 *   /deploys    -> List active branches, latest 5 commits & preview links
 *   /track <id> -> Direct deep-link to track a Coeur parcel
 */

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function verifyDiscordSignature(request, rawBody, publicKeyHex) {
  const signature = request.headers.get("X-Signature-Ed25519");
  const timestamp = request.headers.get("X-Signature-Timestamp");
  if (!signature || !timestamp || !publicKeyHex) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      hexToBytes(publicKeyHex.trim()),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const message = new TextEncoder().encode(timestamp + rawBody);
    return await crypto.subtle.verify("Ed25519", key, hexToBytes(signature), message);
  } catch {
    return false;
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sanitizeBranchForPreview(branch) {
  return branch
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function githubHeaders(env) {
  const headers = {
    "User-Agent": "Coeur-Discord-Bot",
    Accept: "application/vnd.github+json",
  };
  if (env.GITHUB_TOKEN) headers["Authorization"] = `Bearer ${env.GITHUB_TOKEN}`;
  return headers;
}

async function fetchGitHubDeploys(env) {
  const repo = (env.GITHUB_REPO || "NEMO734/adepah").trim();
  const headers = githubHeaders(env);

  const [branchesRes, commitsRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${repo}/branches?per_page=6`, { headers }),
    fetch(`https://api.github.com/repos/${repo}/commits?per_page=5`, { headers }),
  ]);

  const branches = branchesRes.ok ? await branchesRes.json() : [];
  const commits = commitsRes.ok ? await commitsRes.json() : [];
  return { repo, branches, commits };
}

async function fetchLatestBuildStatus(env) {
  const repo = (env.GITHUB_REPO || "NEMO734/adepah").trim();
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/runs?per_page=1`, {
    headers: githubHeaders(env),
  });
  const data = res.ok ? await res.json() : { workflow_runs: [] };
  return { repo, run: data.workflow_runs?.[0] || null };
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return jsonResponse({ ok: true, bot: "Coeur Logistics Discord Bot", status: "online" });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const rawBody = await request.text();
    const isValid = await verifyDiscordSignature(request, rawBody, env.DISCORD_PUBLIC_KEY);
    if (!isValid) {
      return new Response("Invalid request signature", { status: 401 });
    }

    const interaction = JSON.parse(rawBody);

    // Type 1: Discord Interactions Endpoint Verification PING
    if (interaction.type === 1) {
      return jsonResponse({ type: 1 });
    }

    // Type 2: Slash Command
    if (interaction.type === 2) {
      const name = interaction.data?.name;
      const repo = (env.GITHUB_REPO || "NEMO734/adepah").trim();
      const liveUrl = (env.LIVE_SITE_URL || "https://adepah-three.vercel.app").replace(/\/+$/, "");

      if (name === "ping") {
        return jsonResponse({
          type: 4,
          data: {
            embeds: [
              {
                title: "Coeur Bot Online",
                description: "Running 24/7 on Cloudflare Workers (zero home server required).",
                color: 0xc8102e,
                timestamp: new Date().toISOString(),
              },
            ],
          },
        });
      }

      if (name === "site") {
        return jsonResponse({
          type: 4,
          data: {
            embeds: [
              {
                title: "Coeur Logistics — Live Portal Links",
                description: "Jump straight into the live Customer Home or Staff & Warehouses dashboard.",
                color: 0xc8102e,
                fields: [
                  { name: "Customer Home", value: liveUrl, inline: false },
                  { name: "Staff & Warehouses", value: `${liveUrl}/ops`, inline: false },
                ],
                timestamp: new Date().toISOString(),
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  { type: 2, style: 5, label: "Open Customer Home", url: liveUrl },
                  { type: 2, style: 5, label: "Staff & Warehouses", url: `${liveUrl}/ops` },
                  { type: 2, style: 5, label: "GitHub Repo", url: `https://github.com/${repo}` },
                ],
              },
            ],
          },
        });
      }

      if (name === "status") {
        try {
          const { run } = await fetchLatestBuildStatus(env);
          if (!run) {
            return jsonResponse({ type: 4, data: { content: "No CI builds found yet." } });
          }
          const ok = run.conclusion === "success";
          const sha = String(run.head_sha || "").slice(0, 7);
          const msg = String(run.display_title || "Update").slice(0, 120);
          return jsonResponse({
            type: 4,
            data: {
              embeds: [
                {
                  title: `Build Status: ${(run.conclusion || run.status || "running").toUpperCase()}`,
                  url: run.html_url,
                  color: ok ? 0x10b981 : run.status === "in_progress" ? 0xf59e0b : 0xef4444,
                  fields: [
                    { name: "Commit", value: `\`${sha}\` ${msg}`, inline: false },
                    { name: "Author", value: run.actor?.login || "team", inline: true },
                    { name: "Branch", value: run.head_branch || "main", inline: true },
                  ],
                  timestamp: run.updated_at || new Date().toISOString(),
                },
              ],
              components: [
                {
                  type: 1,
                  components: [
                    { type: 2, style: 5, label: "Open Live Site", url: liveUrl },
                    { type: 2, style: 5, label: "View Build Logs", url: run.html_url },
                  ],
                },
              ],
            },
          });
        } catch (err) {
          return jsonResponse({
            type: 4,
            data: { content: `Could not check status: ${err instanceof Error ? err.message : "error"}` },
          });
        }
      }

      if (name === "track") {
        const rawId = interaction.data?.options?.find((o) => o.name === "id")?.value || "";
        const trackingId = String(rawId).trim().toUpperCase();
        const deepLink = trackingId ? `${liveUrl}/?track=${encodeURIComponent(trackingId)}` : liveUrl;
        return jsonResponse({
          type: 4,
          data: {
            embeds: [
              {
                title: trackingId ? `Track Parcel ${trackingId}` : "Track a Coeur Parcel",
                description: trackingId
                  ? `Click below to open live tracking, rerouting, and cancellation status for **\`${trackingId}\`**.`
                  : "Click below to open the Coeur Logistics tracking page.",
                color: 0xc8102e,
              },
            ],
            components: [
              {
                type: 1,
                components: [{ type: 2, style: 5, label: `Track ${trackingId || "Parcel"}`, url: deepLink }],
              },
            ],
          },
        });
      }

      if (name === "deploys") {
        try {
          const { branches, commits } = await fetchGitHubDeploys(env);
          const previewHost = (env.CF_PREVIEW_BASE || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");

          const branchLines = branches.map((b) => {
            const sha = (b.commit?.sha || "").slice(0, 7);
            if (b.name === "main") {
              return `• **\`main\`** (\`${sha}\`) → [Live Site](${liveUrl})`;
            }
            const slug = sanitizeBranchForPreview(b.name);
            const url = previewHost
              ? `https://${slug}-${previewHost}`
              : `https://github.com/${repo}/tree/${encodeURIComponent(b.name)}`;
            return `• **\`${b.name}\`** (\`${sha}\`) → [Preview](${url})`;
          });

          const commitLines = commits.slice(0, 5).map((c) => {
            const sha = (c.sha || "").slice(0, 7);
            const msg = String(c.commit?.message || "").split("\n")[0].slice(0, 68);
            const author = c.author?.login || c.commit?.author?.name || "team";
            return `\`${sha}\` **${author}**: ${msg}`;
          });

          return jsonResponse({
            type: 4,
            data: {
              embeds: [
                {
                  title: "Coeur Logistics — Versions & Previews",
                  url: `https://github.com/${repo}`,
                  color: 0xc8102e,
                  fields: [
                    {
                      name: "Branches & Preview Links",
                      value: branchLines.length ? branchLines.join("\n") : "No branches found.",
                      inline: false,
                    },
                    {
                      name: "Latest 5 Updates",
                      value: commitLines.length ? commitLines.join("\n") : "No commits found.",
                      inline: false,
                    },
                  ],
                  footer: { text: `Repo: ${repo} • Powered by Cloudflare Workers` },
                  timestamp: new Date().toISOString(),
                },
              ],
              components: [
                {
                  type: 1,
                  components: [
                    { type: 2, style: 5, label: "Open Live Site", url: liveUrl },
                    { type: 2, style: 5, label: "Staff & Warehouses", url: `${liveUrl}/ops` },
                  ],
                },
              ],
            },
          });
        } catch (err) {
          return jsonResponse({
            type: 4,
            data: { content: `Could not fetch deployments: ${err instanceof Error ? err.message : "error"}` },
          });
        }
      }

      return jsonResponse({ type: 4, data: { content: `Unknown command: /${name}` } });
    }

    return jsonResponse({ error: "Unhandled interaction type" }, 400);
  },
};
