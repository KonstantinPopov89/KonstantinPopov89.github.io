import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser } from "linkedom";
import { collectProjects, countLabel, renderSections } from "./catalog.mjs";
import { publicPagesFromPrivateRepos } from "./private-pages.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(root, process.argv[2] || "_site/index.html");
const parseHtml = (html) => new DOMParser().parseFromString(html, "text/html");
const [template, shared, client] = await Promise.all(
  ["src/page.html", "catalog.mjs", "src/browser.js"].map((name) => readFile(resolve(root, name), "utf8"))
);

// The last published page helps retain verified destinations during transient
// project outages. Its address is fixed, and GitHub credentials stay on the API.
let lastPage = "";
if (process.env.GITHUB_ACTIONS === "true") {
  try {
    const live = await fetch("https://konstantinpopov89.github.io/", {
      headers: { "cache-control": "no-cache" }, signal: AbortSignal.timeout(12000)
    });
    if (live.ok) lastPage = await live.text();
  } catch { /* the first build has no predecessor */ }
}
let previous = [];
try {
  const backup = lastPage || await readFile(resolve(root, "index.html"), "utf8");
  const snapshot = parseHtml(backup).querySelector("#snapshot");
  if (snapshot) previous = JSON.parse(snapshot.textContent);
} catch { /* a fresh checkout can build solely from the GitHub API */ }

const apiHeaders = { Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) apiHeaders.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
const [publicRepos, additionalSites] = await Promise.all([
  collectProjects({ previous, verifyAll: true, parseHtml, apiHeaders }),
  publicPagesFromPrivateRepos({ token: process.env.PAGES_DISCOVERY_TOKEN, previous, parseHtml })
]);
const projects = [...publicRepos, ...additionalSites];
const replacements = {
  COUNT: countLabel(projects.length),
  DIRECTORY: renderSections(projects),
  SNAPSHOT: JSON.stringify(projects).replaceAll("<", "\\u003c"),
  PROGRAM: shared + "\n" + client
};
const html = template.replace(/@@(COUNT|DIRECTORY|SNAPSHOT|PROGRAM)@@/g, (_, key) => replacements[key]);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
console.log(countLabel(projects.length) + ", public HTML written");
if (process.env.GITHUB_OUTPUT) {
  await writeFile(process.env.GITHUB_OUTPUT, "changed=" + String(html !== lastPage) + "\n", { flag: "a" });
}
