const directory = document.getElementById("directory");
const total = document.getElementById("total");
const search = document.getElementById("search");
const empty = document.getElementById("empty");
let projects = JSON.parse(document.getElementById("snapshot").textContent);

function searchable(text) {
  return text.toLocaleLowerCase("ru").replaceAll("ё", "е").replaceAll("‑", "-");
}

function filter() {
  const words = searchable(search.value).trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const section of directory.querySelectorAll(".shelf")) {
    let visible = 0;
    const heading = section.querySelector("h2").textContent;
    for (const row of section.querySelectorAll("[data-project]")) {
      const text = searchable([heading, row.dataset.project, row.querySelector(".project-name").textContent,
        row.querySelector(".description").textContent].join(" "));
      row.hidden = !words.every((word) => text.includes(word));
      if (!row.hidden) visible++;
    }
    section.hidden = visible === 0;
    section.querySelector(".section-count").textContent = String(visible);
    section.querySelector(".section-count").setAttribute("aria-label", countLabel(visible));
    count += visible;
  }
  total.textContent = words.length ? countLabel(count) + " из " + projects.length : countLabel(projects.length);
  empty.hidden = !words.length || count !== 0;
}

function resetSearch() {
  search.value = "";
  filter();
  search.focus();
}

document.getElementById("search-box").hidden = false;
document.getElementById("clear").addEventListener("click", resetSearch);
search.addEventListener("input", filter);
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && search.value) { event.preventDefault(); resetSearch(); }
});

async function refresh() {
  try {
    const publicRepos = await collectProjects({ previous: projects,
      parseHtml: (html) => new DOMParser().parseFromString(html, "text/html") });
    const publicUrls = new Set(publicRepos.map((p) => p.url));
    const updated = [...publicRepos, ...projects.filter((p) => p.fromPublicPage && !publicUrls.has(p.url))];
    if (JSON.stringify(projects) !== JSON.stringify(updated)) {
      projects = updated;
      directory.innerHTML = renderSections(projects);
      filter();
    }
  } catch {
    document.getElementById("note").textContent = "Показана сохранённая версия каталога.";
  }
}

if (location.protocol === "https:" || location.protocol === "http:") refresh();
