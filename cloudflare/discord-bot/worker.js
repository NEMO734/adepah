/**
 * =============================================================================
 * COEUR LOGISTICS — Serverless Discord Bot (Cloudflare Workers, $0/month)
 * =============================================================================
 * Zero dependencies! Uses Cloudflare's native Web Crypto Ed25519 verification.
 * Runs 24/7 on Cloudflare's edge with no Arch server or VPS needed.
 *
 * Slash Commands:
 *   /ping       -> Confirm bot is online
 *   /site       -> Get live Coeur Logistics Customer + Staff links
 *   /deploys    -> List recent commits, branches & clickable Cloudflare preview links
 *   /track <id> -> Quick link to track a Coeur parcel
 *
 * Required Worker Secrets (Cloudflare Dashboard -> Worker -> Settings -> Variables):
 *   DISCORD_PUBLIC_KEY  (from Discord Developer Portal -> General Information -> Public Key)
 *
 * Optional Worker Variables:
 *   GITHUB_REPO         (default: "NEMO734/adepah")
 *   LIVE_SITE_URL       (e.g. "https://coeur-logistics.<your-subdomain>.workers.dev")
 *   CF_PREVIEW_BASE     (e.g. "coeur-logistics.<your-subdomain>.workers.dev")
 *   GITHUB_TOKEN        (optional, only needed if repo becomes private)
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

async function fetchGitHubDeploys(env) {
  const repo = (env.GITHUB_REPO || "NEMO734/adepah").trim();
  const headers = {
    "User-Agent": "Coeur-Discord-Bot",
    Accept: "application/vnd.github+json",
  };
  if (env.GITHUB_TOKEN) headers["Authorization"] = `Bearer ${env.GITHUB_TOKEN}`;

  const [branchesRes, commitsRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${repo}/branches?per_page=6`, { headers }),
    fetch(`https://api.github.com/repos/${repo}/commits?per_page=5`, { headers }),
  ]);

  const branches = branchesRes.ok ? await branchesRes.json() : [];
  const commits = commitsRes.ok ? await commitsRes.json() : [];
  return { repo, branches, commits };
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return jsonResponse({
        ok: true,
        bot: "Coeur Logistics Discord Bot",
        status: "online",
      });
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

    // Type 1: Discord Endpoint Verification PING
    if (interaction.type === 1) {
      return jsonResponse({ type: 1 });
    }

    // Type 2: Slash Command (APPLICATION_COMMAND)
    if (interaction.type === 2) {
      const name = interaction.data?.name;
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
                title: "Coeur Logistics — Live Links",
                color: 0xc8102e,
                fields: [
                  { name: "Customer Home (Track & Ship)", value: liveUrl, inline: false },
                  { name: "Staff & Warehouses Portal", value: `${liveUrl}/ops`, inline: false },
                  { name: "GitHub Repository", value: `https://github.com/${env.GITHUB_REPO || "NEMO734/adepah"}`, inline: false },
                ],
                timestamp: new Date().toISOString(),
              },
            ],
          },
        });
      }

      if (name === "track") {
        const rawId = interaction.data?.options?.find((o) => o.name === "id")?.value || "";
        const trackingId = String(rawId).trim().toUpperCase();
        return jsonResponse({
          type: 4,
          data: {
            embeds: [
              {
                title: `Track Parcel: ${trackingId || "Coeur Lookup"}`,
                description: trackingId
                  ? `Open Coeur Logistics and enter **\`${trackingId}\`** in the tracking bar:\n${liveUrl}`
                  : `Open Coeur Logistics to track a parcel:\n${liveUrl}`,
                color: 0xc8102e,
              },
            ],
          },
        });
      }

      if (name === "deploys") {
        try {
          const { repo, branches, commits } = await fetchGitHubDeploys(env);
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
            },
          });
        } catch (err) {
          return jsonResponse({
            type: 4,
            data: {
              content: `Could not fetch deployments right now: ${err instanceof Error ? err.message : "unknown error"}`,
            },
          });
        }
      }

      return jsonResponse({
        type: 4,
        data: { content: `Unknown command: /${name}` },
      });
    }

    return jsonResponse({ error: "Unhandled interaction type" }, 400);
  },
};
