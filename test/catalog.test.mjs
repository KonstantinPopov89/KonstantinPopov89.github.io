import assert from "node:assert/strict";
import test from "node:test";
import { DOMParser } from "linkedom";
import { collectProjects, listPublicSites, owner, renderSections } from "../catalog.mjs";
import { publicPagesFromPrivateRepos } from "../private-pages.mjs";

const parseHtml = (html) => new DOMParser().parseFromString(html, "text/html");
const repo = (name, id, extra = {}) => ({ name, id, private: false, has_pages: true, owner: { login: owner }, ...extra });
const list = (items) => new Response(JSON.stringify(items), { headers: { "Content-Type": "application/json" } });
const page = (html) => new Response(html, { headers: { "Content-Type": "text/html" } });

test("collects multiple pages, omits the directory, private and unpublished repositories", async () => {
  const first = Array.from({ length: 97 }, (_, i) => repo("site-" + i, i));
  first.push(repo(owner + ".github.io", 97), repo("private", 98, { private: true }), repo("off", 99, { has_pages: false }));
  const calls = [];
  const found = await listPublicSites({}, (url) => {
    calls.push(url.searchParams.get("page"));
    return list(calls.length === 1 ? first : [repo("last-site", 100), repo("other-owner", 101, { owner: { login: "other" } })]);
  });
  assert.deepEqual(calls, ["1", "2"]);
  assert.equal(found.length, 98);
  assert.equal(found.at(-1).name, "last-site");
});

test("a new publication gets real page copy and its own Pages link, an unpublished one disappears", async () => {
  const token = { Authorization: "Bearer test-only" };
  const request = (url, options) => {
    if (new URL(url).hostname === "api.github.com") {
      assert.equal(options.headers, token);
      return list([repo("new-demo", 51, { homepage: "https://unrelated.example/" }), repo("gone", 12, { has_pages: false })]);
    }
    assert.equal(url, "https://konstantinpopov89.github.io/new-demo/");
    assert.equal(options.headers?.Authorization, undefined);
    return page('<html><head><title>Новый проект</title><meta name="description" content="Описание с сайта"></head></html>');
  };
  const projects = await collectProjects({ previous: [{ name: "gone" }], request, parseHtml, apiHeaders: token });
  assert.deepEqual(projects.map((p) => [p.name, p.group, p.title, p.description]),
    [["new-demo", "other", "Новый проект", "Описание с сайта"]]);
  assert.equal(parseHtml(renderSections(projects)).querySelector("a").getAttribute("href"), projects[0].url);
});

test("discovers a nested Russian landing from public navigation without a project-specific address", async () => {
  let changed = false;
  const request = (url) => {
    if (new URL(url).hostname === "api.github.com") return list([repo("future-demo", 99)]);
    if (String(url).endsWith("/nested/ru/")) return page("<title>Демо</title>");
    if (changed) return page("<title>Новая главная</title>");
    return new Response('<a href="nested/ru/404/">Русский</a>', {status: 404, headers: {"content-type":"text/html"}});
  };
  const first = await collectProjects({ request, parseHtml });
  assert.match(first[0].url, /nested\/ru\/$/);
  changed = true;
  const next = await collectProjects({ request, parseHtml, previous: first, verifyAll: true });
  assert.equal(next[0].url, "https://konstantinpopov89.github.io/future-demo/");
});

test("a transient API failure rejects the refresh instead of replacing a saved list with an empty one", async () => {
  await assert.rejects(collectProjects({ request: () => new Response(null, { status: 403 }), parseHtml }), /403/);
});

test("a site without a working landing is counted only after its page goes live", async () => {
  let live = false;
  const request = (url) => {
    if (new URL(url).pathname.endsWith("/repos")) return list([repo("coming", 6)]);
    if (new URL(url).pathname.endsWith("/readme")) return new Response(null, { status: 404 });
    return live ? page("<h1>Coming</h1><p>О проекте</p>") : new Response(null, { status: 404 });
  };
  const first = await collectProjects({ request, parseHtml });
  assert.deepEqual(first, []);
  live = true;
  const next = await collectProjects({ request, parseHtml, previous: first });
  assert.equal(next[0].url, "https://konstantinpopov89.github.io/coming/");
  assert.equal(next[0].description, "О проекте");
});

test("finds a documented Pages landing, ignoring unrelated README links", async () => {
  const request = (url) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith("/repos")) return list([repo("manual", 1)]);
    if (pathname.endsWith("/readme")) return page('<a href="https://example.org/">Sponsor</a><a href="https://konstantinpopov89.github.io/manual/site/">Открыть демо</a>');
    if (pathname.endsWith("/site/")) return page("<title>Руководство</title>");
    return new Response(null, { status: 404 });
  };
  const sites = await collectProjects({ request, parseHtml });
  assert.equal(sites[0].url, "https://konstantinpopov89.github.io/manual/site/");
});

test("finds the only published HTML file in docs and keeps a working URL if the README goes offline", async () => {
  const address = "https://konstantinpopov89.github.io/single/report.html";
  let metadataAvailable = true;
  const request = (url) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith("/repos")) return list([repo("single", 11, { default_branch: "main" })]);
    if (String(url) === address) return page("<title>Отчёт</title><p>Обзор показателей</p>");
    if (!metadataAvailable && new URL(url).hostname === "api.github.com") return new Response(null, { status: 503 });
    if (pathname.endsWith("/pages")) return list({source:{branch:"release",path:"/docs"}});
    if (pathname.endsWith("/contents/docs")) return list([{name:"404.html",type:"file"},{name:"report.html",type:"file"}]);
    return new Response(null, { status: 404 });
  };
  const first = await collectProjects({ request, parseHtml });
  assert.equal(first[0].url, address);
  metadataAvailable = false;
  const next = await collectProjects({ previous: first, verifyAll: true, request, parseHtml });
  assert.deepEqual(next, first);
});

test("retains verified links during project outages and renders repository descriptions as text", async () => {
  const previous = [{ name: "demo", url: "https://konstantinpopov89.github.io/demo/ru/", title: "Демо" }];
  const text = '<img alt="текст описания">';
  const request = (url) => new URL(url).hostname === "api.github.com" ? list([repo("demo", 1, { description: text })])
    : new Response(null, { status: 503 });
  const result = await collectProjects({ request, parseHtml, previous, verifyAll: true });
  assert.equal(result[0].url, previous[0].url);
  const doc = parseHtml(renderSections(result));
  assert.equal(doc.querySelector("img"), null);
  assert.equal(doc.querySelector(".description").textContent, text);
});

test("a public site backed by private code only contributes the public website's metadata", async () => {
  const request = (url, options) => {
    const { hostname, pathname } = new URL(url);
    if (hostname === "api.github.com") {
      assert.ok(options.headers.Authorization);
      if (pathname === "/user/repos") return list([repo("hidden-source", 5, { private: true, description: "internal-draft" }),
        repo("restricted", 6, { private: true })]);
      return list({ public: pathname.includes("hidden-source"), html_url: "https://example.org/" });
    }
    assert.equal(options.headers?.Authorization, undefined);
    return page('<title>Публичный сайт</title><meta name="description" content="Открытый каталог">');
  };
  const sites = await publicPagesFromPrivateRepos({ token: "fixture", request, parseHtml });
  assert.equal(sites.length, 1);
  assert.equal(sites[0].title, "Публичный сайт");
  assert.equal(sites[0].url, "https://example.org/");
  assert.doesNotMatch(JSON.stringify(sites), /hidden-source|internal-draft|restricted|fixture/);
  assert.deepEqual(await publicPagesFromPrivateRepos({ request: () => assert.fail("no credential needed") }), []);
});
