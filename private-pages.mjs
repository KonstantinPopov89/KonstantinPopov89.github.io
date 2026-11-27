import { inspectEntry, owner, shortText } from "./catalog.mjs";

// Optional, build-only discovery. Only information from the publicly served
// website may leave this function. No source repository names or descriptions.
export async function publicPagesFromPrivateRepos({ token, parseHtml, previous = [], request = fetch }) {
  if (!token) return [];
  const api = async (path) => request(new URL(path, "https://api.github.com/"), {
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(15000), redirect: "error"
  });
  const sites = [];
  for (let page = 1; ; page++) {
    const batch = await api("user/repos?affiliation=owner&visibility=private&per_page=100&page=" + page);
    if (!batch.ok) throw new Error("Private-source inventory: HTTP " + batch.status);
    const repos = await batch.json();
    for (const repo of repos) {
      if (!repo.private || !repo.has_pages || repo.owner?.login?.toLowerCase() !== owner.toLowerCase()) continue;
      const settings = await api("repos/" + owner + "/" + encodeURIComponent(repo.name) + "/pages");
      if (settings.status === 404 || settings.status === 403) continue;
      if (!settings.ok) throw new Error("Pages settings: HTTP " + settings.status);
      const config = await settings.json();
      if (config.public !== true || !config.html_url) continue;
      const url = new URL(config.html_url);
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) continue;
      const old = previous.find((p) => p.fromPublicPage && p.url === url.href);
      let detail;
      try {
        detail = await inspectEntry([url.href], true, parseHtml, request);
      } catch {
        if (old) sites.push(old);
        continue;
      }
      if (detail.unavailable) continue;
      sites.push({ name: url.href, group: "other", title: shortText(detail.title || url.hostname, 76),
        description: shortText(detail.description || "Автор пока не добавил описание.", 150),
        url: detail.url, fromPublicPage: true });
    }
    if (repos.length < 100) return sites.sort((a, b) => a.url.localeCompare(b.url));
  }
}
