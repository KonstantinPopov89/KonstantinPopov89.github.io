export const owner = "KonstantinPopov89";
const pagesHost = owner.toLowerCase() + ".github.io";
const defaultGroup = "other";

// These notes give existing projects short Russian descriptions. The live list
// of repositories decides membership, including projects without a note.
export const sections = [
  { id: "park-sites", title: "Сайты парков", entries: [
    ["tyumen-park-demo", "Открытое небо", "Демо сайта парка в Тюмени. Аттракционы Цветного бульвара и билеты."],
    ["funny-park-tolyatti-demos", "ФАННИ парк", "Две версии сайта для тех, кто планирует выходной в Тольятти."],
    ["vokrugsveta-park-demo", "Вокруг света", "Демо сайта омского парка с афишей, билетами и пополнением карты."],
    ["vokrugsveta-queue-demo", "Своё время", "Электронная очередь в Омске глазами гостя и сотрудника. Демо."]
  ]},
  { id: "yerevan", title: "Парк Победы в Ереване", entries: [
    ["victory-park-family-demo", "Семейный визит", "Подбор аттракционов и билетов для всей семьи. Демо."],
    ["victory-park-krasinsky-demo", "Аттракционы и билеты", "Демо выбора между разовой поездкой и безлимитным билетом.", "ru/"],
    ["victory-park-scratch-demo", "Ваш день в парке", "Прототип маршрута с избранными аттракционами и QR-билетом.", "ru/"],
    ["victory-park-yerevan-concept", "Парк лесных полян", "Концепция развития парка, мастер-план и сценарии посещения."]
  ]},
  { id: "concepts", title: "Концепции парков", entries: [
    ["mega-teply-stan-concepts", "МЕГА Тёплый Стан", "Восемь направлений тематизации парка, по три кадра на каждое."],
    ["gorky-park-saltan-concepts", "Парк Горького", "Три концепции семейной зоны по «Сказке о царе Салтане»."],
    ["ekb-bazhov-concept", "Преображенский парк", "Концепция «Приметы» по сказам Бажова, Екатеринбург."]
  ]},
  { id: "reports", title: "Отчёты и мониторинг", entries: [
    ["parks-pulse", "Пульс парков", "Выручка парков в течение дня. Вход по паролю."],
    ["victory-park-pulse", "Пульс Парка Победы", "Выручка и темп продаж в Ереване. Вход по паролю."],
    ["ride-ops-dashboard", "Работа аттракционов", "Последний сигнал и история работы каждого аттракциона."],
    ["ekb-rink-reports", "Катки Екатеринбурга", "Рекомендации на день и недельные отчёты. Для входа нужен ключ."],
    ["weekly-demo-park-report-w32", "Неделя парка", "Образец недельного отчёта о выручке, погоде и событиях."]
  ]},
  { id: "reference", title: "Справочники", entries: [
    ["park-ancillary-guide", "Дополнительные заработки парка", "Подбор допуслуг, две главы с фото, схемы экономик и реестр 264 парков. Вход по паролю."],
    ["world-parks-atlas", "Парки мира", "Иллюстрированный атлас с картой и сравнением парков."],
    ["attractions-encyclopedia", "Аттракционы мира", "Модели и производители оборудования. Можно сравнить характеристики."],
    ["attractions-law", "Закон об аттракционах", "Разбор 343-ФЗ на примерах регистрации, проверок и обучения."],
    ["343fz", "343-ФЗ по ролям", "Проверка применимости закона и калькулятор простоя аттракциона."]
  ]},
  { id: defaultGroup, title: "Другие проекты", entries: [
    ["skolkovo-ai-1c", "ИИ-агенты в 1С", "Три выступления AI-клуба Сколково со схемами и примерами."],
    ["tishe-stoic", "Тише", "Карточки по стоицизму с вопросами для размышления."],
    ["myshows-serials", "Гербарий сериалов", "История просмотров MyShows и подбор сериала на вечер."]
  ]}
];

const notes = new Map();
for (const section of sections) {
  for (const [name, title, description, path] of section.entries) {
    notes.set(name, { group: section.id, title, description, path });
  }
}

export async function listPublicSites(headers = {}, request = fetch) {
  const repositories = new Map();
  for (let page = 1; ; page++) {
    const url = new URL("https://api.github.com/users/" + owner + "/repos");
    url.search = new URLSearchParams({ type: "owner", sort: "full_name",
      direction: "asc", per_page: "100", page: String(page) });
    const response = await request(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("GitHub repository list: HTTP " + response.status);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error("Invalid GitHub repository list");
    for (const repo of batch) {
      if (!repo.private && repo.has_pages && repo.owner?.login.toLowerCase() === owner.toLowerCase()
          && repo.name.toLowerCase() !== pagesHost) repositories.set(repo.id, repo);
    }
    if (batch.length < 100) return [...repositories.values()];
  }
}

function entryUrls(repo, note) {
  const root = "https://" + pagesHost + "/" + encodeURIComponent(repo.name) + "/";
  const urls = new Set();
  if (note?.path) urls.add(new URL(note.path, root).href);
  // A repository homepage may be an unrelated commercial or official website.
  // Only a path inside this project's Pages address is a candidate here.
  try {
    const homepage = new URL(repo.homepage);
    if (homepage.href.startsWith(root) && !homepage.search && !homepage.hash) urls.add(homepage.href);
  } catch { /* homepage is optional */ }
  urls.add(root);
  return [...urls];
}

function tidy(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

export function shortText(value, length) {
  const clean = tidy(value);
  if (clean.length <= length) return clean;
  const part = clean.slice(0, length - 1);
  return (part.replace(/\s+\S*$/, "") || part).trimEnd() + "…";
}

async function readHead(response, navigation = false) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let html = "", size = 0;
  try {
    while (size < 160000) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      html += decoder.decode(value, { stream: true });
      if (!navigation && /<\/p\s*>/i.test(html)) break;
    }
    return html + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function publishedLinks(doc, base, root, fromReadme) {
  const links = [];
  for (const a of doc.querySelectorAll("a[href]")) {
    let candidate;
    try { candidate = new URL(a.getAttribute("href"), base); } catch { continue; }
    if (!candidate.href.startsWith(root) || candidate.username || candidate.password) continue;
    candidate.search = ""; candidate.hash = "";
    const label = tidy(a.getAttribute("aria-label") || a.textContent);
    // Some sites publish a language chooser at their 404, e.g. /v6/ru/404/.
    // Its public parent is a candidate only if it really serves a landing page.
    const errorFolder = /\/(?:404|not-found)(?:\/index\.html?)?\/?$/i;
    const language = /^(русский|english|հայերեն|ru|en|hy)$/i.test(label);
    let priority;
    if (errorFolder.test(candidate.pathname)) {
      candidate.pathname = candidate.pathname.replace(errorFolder, "/");
      priority = /^(русский|ru)$/i.test(label) ? 1 : 3;
    } else if (/главн|на сайт|открыть|перейти|домой|home|visit site|open demo/i.test(label) || a.rel === "home") {
      priority = 0;
    } else if (language || fromReadme) {
      priority = 2;
    } else continue;
    if (/\.[a-z0-9]+$/i.test(candidate.pathname) && !/\.html?$/i.test(candidate.pathname)) continue;
    links.push({ url: candidate.href, priority });
  }
  return links.sort((a, b) => a.priority - b.priority).map((link) => link.url);
}

// A small report can have one HTML file and no index or advertised landing.
// Inspect only the public publishing directory, then verify the actual URL.
async function singleFileFromSource(repo, headers, request) {
  const api = "https://api.github.com/repos/" + owner + "/" + encodeURIComponent(repo.name);
  async function json(path) {
    const res = await request(api + path, { headers, redirect: "error", signal: AbortSignal.timeout(10000) });
    if (res.ok) return res.json();
    await res.body?.cancel();
    return null;
  }
  const settings = await json("/pages");
  const source = settings?.source;
  let ref = source?.branch;
  if (!ref) {
    const deployments = await json("/deployments?environment=github-pages&per_page=1");
    ref = deployments?.[0]?.sha || repo.default_branch;
  }
  if (!ref) return [];
  const folder = (source?.path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const readDir = (name) => json("/contents" + (name ? "/" + name : "") + "?ref=" + encodeURIComponent(ref));
  const files = await readDir(folder);
  if (!Array.isArray(files)) return [];
  const directories = [files];
  if (!source && files.some((file) => file.type === "dir" && file.name === "docs")) {
    const docs = await readDir("docs");
    if (Array.isArray(docs)) directories.push(docs);
  }
  const candidates = new Set();
  for (const entries of directories) {
    const html = entries.filter((f) => f.type === "file" && /\.html?$/i.test(f.name)
      && !/^(?:404|403|500|offline|not-found|error)\./i.test(f.name));
    if (html.length === 1) candidates.add(encodeURIComponent(html[0].name));
  }
  return [...candidates];
}

export async function inspectEntry(urls, needsCopy, parseHtml, request, { readme, sourceFile, previousUrl } = {}) {
  const root = urls.at(-1);
  const candidates = new Set(urls);
  if (previousUrl?.startsWith(root)) candidates.add(previousUrl);
  let transient;
  async function probe(url) {
    const response = await request(url, { signal: AbortSignal.timeout(12000), credentials: "omit" });
    const html = response.headers.get("content-type")?.includes("text/html");
    if (!response.ok && response.status !== 404 && response.status !== 410) {
      await response.body?.cancel();
      throw new Error("Pages entry: HTTP " + response.status);
    }
    if (!html || !response.body) {
      await response.body?.cancel();
      return response.ok ? { url } : null;
    }
    const doc = parseHtml(await readHead(response, !response.ok));
    const title = tidy(doc.querySelector("title")?.textContent);
    const isError = !response.ok || /^(?:404\b|page not found\b|страница не найдена(?:\s|[·|:.!?-]|$))/iu.test(title);
    if (isError) {
      for (const link of publishedLinks(doc, url, root, false)) {
        if (candidates.size < urls.length + 6) candidates.add(link);
      }
      return null;
    }
    if (!needsCopy) return { url };
    const meta = (key) => tidy(doc.querySelector('meta[name="' + key + '"],meta[property="' + key + '"]')?.getAttribute("content"));
    return { url, title: meta("og:title") || title || tidy(doc.querySelector("h1")?.textContent),
      description: meta("description") || meta("og:description") || tidy(doc.querySelector("main p,article p,p")?.textContent) };
  }
  const attempted = new Set();
  async function findWorking() {
    for (const url of candidates) {
      if (attempted.has(url)) continue;
      attempted.add(url);
      try {
        const result = await probe(url);
        if (result) return result;
      } catch (error) { transient = error; }
    }
    return null;
  }
  const direct = await findWorking();
  if (direct) return direct;
  if (readme) {
    try {
      const response = await readme();
      if (response.ok && response.body) {
        const doc = parseHtml(await readHead(response, true));
        for (const link of publishedLinks(doc, root, root, true).slice(0, 6)) candidates.add(link);
        const documented = await findWorking();
        if (documented) return documented;
      } else await response.body?.cancel();
    } catch (error) { transient = error; }
  }
  if (sourceFile) {
    for (const file of await sourceFile()) candidates.add(new URL(file, root).href);
    const single = await findWorking();
    if (single) return single;
  }
  if (transient) throw transient;
  return { unavailable: true };
}

export async function collectProjects({ previous = [], verifyAll = false, parseHtml,
  apiHeaders = {}, request = fetch } = {}) {
  const repos = await listPublicSites(apiHeaders, request);
  const prior = new Map(previous.map((project) => [project.name, project]));
  async function project(repo) {
    const name = repo.name;
    const note = notes.get(name.toLowerCase());
    const old = prior.get(name);
    const urls = entryUrls(repo, note);
    let detail = old || {};
    if (verifyAll || !old) {
      try {
        const readme = () => request("https://api.github.com/repos/" + owner + "/" + encodeURIComponent(name) + "/readme",
          { headers: { ...apiHeaders, Accept: "application/vnd.github.html+json" },
            signal: AbortSignal.timeout(10000), redirect: "error" });
        detail = await inspectEntry(urls, !note, parseHtml, request, {
          readme, previousUrl: old?.url, sourceFile: () => singleFileFromSource(repo, apiHeaders, request)
        });
      } catch {
        // Keep a previously verified link on transient errors. A new site is
        // retried at the next visit or build until a working link is verified.
        if (!old) return null;
        detail = old;
      }
    }
    if (detail.unavailable) return null;
    const title = note?.title || detail.title || old?.title || name.replace(/[-_]+/g, " ");
    const description = note?.description || tidy(repo.description) || detail.description
      || old?.description || "Автор пока не добавил описание.";
    return { name, group: note?.group || defaultGroup, title: shortText(title, 76), description: shortText(description, 150),
      url: detail.url };
  }
  const results = [];
  for (let i = 0; i < repos.length; i += 5) {
    results.push(...await Promise.all(repos.slice(i, i + 5).map(project)));
  }
  return results.filter(Boolean).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => entities[char]);
}

export function countLabel(n) {
  const last = n % 10, lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return n + " проектов";
  if (last === 1) return n + " проект";
  return n + (last >= 2 && last <= 4 ? " проекта" : " проектов");
}

export function renderSections(projects) {
  return sections.map((section) => {
    const ranks = new Map(section.entries.map(([name], index) => [name, index]));
    const items = projects.filter((p) => p.group === section.id).sort((a, b) => {
      const diff = (ranks.get(a.name) ?? Infinity) - (ranks.get(b.name) ?? Infinity);
      return diff || a.title.localeCompare(b.title, "ru");
    });
    if (!items.length) return "";
    const links = items.map((p) => {
      return '<li data-project="' + escapeHtml(p.name) + '"><a class="project" href="' + escapeHtml(p.url) + '">'
        + '<span class="project-name">' + escapeHtml(p.title) + '<i class="arrow" aria-hidden="true">↗</i></span>'
        + '<span class="description">' + escapeHtml(p.description) + '</span></a></li>';
    }).join("");
    return '<section class="shelf" id="' + section.id + '" aria-labelledby="h-' + section.id + '">'
      + '<div class="section-head"><h2 id="h-' + section.id + '">' + escapeHtml(section.title) + '</h2>'
      + '<span class="section-count" aria-label="' + countLabel(items.length) + '">' + items.length + '</span></div>'
      + '<ul>' + links + '</ul></section>';
  }).join("\n");
}
