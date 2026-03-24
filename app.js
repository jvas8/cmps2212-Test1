//Jeimy Vasquez
//CMPS2212-Test #1

//CONFIG
const API_KEY = window.APP_CONFIG?.API_KEY ?? "YOUR_API_KEY_HERE";
const BASE    = "https://api.themoviedb.org/3";
const IMG_SM  = "https://image.tmdb.org/t/p/w185";
const IMG_LG  = "https://image.tmdb.org/t/p/w780";

//STATE
const cache      = new Map(); 
let   controller = null;     
let   timer      = null; 
let   activeIdx  = -1;   

//DOM REFERENCES
const app         = document.getElementById("app");
const input       = document.getElementById("searchInput");
const resultsList = document.getElementById("results");
const template    = document.getElementById("movie-template");
const clearBtn    = document.getElementById("clearBtn");
const resultCount = document.getElementById("resultCount");
const cacheBadge  = document.getElementById("cacheBadge");

const emptyState  = document.getElementById("emptyState");
const detailView  = document.getElementById("detailView");
const detailBackdrop = document.getElementById("detailBackdrop");

//LOADING STATE
function setLoading(on) {
  app.setAttribute("data-loading", on ? "true" : "false");
}

//CACHE BADGE
function showCacheBadge(visible) {
  cacheBadge.classList.toggle("show", visible);
}

//RESULT COUNT
function setResultCount(n) {
  resultCount.textContent = n > 0 ? `${n} film${n === 1 ? "" : "s"}` : "";
}

//XSS-SAFE HIGHLIGHT
function buildHighlightedTitle(title, query) {
  const container = document.createElement("span");
  const idx = title.toLowerCase().indexOf(query.toLowerCase());

  if (idx === -1) {
    container.textContent = title;
    return container;
  }

  container.appendChild(document.createTextNode(title.slice(0, idx)));

  const mark = document.createElement("span");
  mark.className = "highlight";
  mark.textContent = title.slice(idx, idx + query.length);

  container.appendChild(mark);
  container.appendChild(document.createTextNode(title.slice(idx + query.length)));

  return container;
}

//RENDER LIST
function renderResults(results, query) {
  resultsList.textContent = "";
  activeIdx = -1;

  if (results.length === 0) {
    const li = document.createElement("li");
    li.className = "no-results";
    li.textContent = "No results found.";
    resultsList.appendChild(li);
    setResultCount(0);
    return;
  }

  const frag = new DocumentFragment();

  results.forEach((movie, i) => {
    const clone = template.content.cloneNode(true);
    const item  = clone.querySelector(".movie-item");

    clone.querySelector(".title").appendChild(
      buildHighlightedTitle(movie.title, query)
    );

    clone.querySelector(".year").textContent =
      movie.release_date ? movie.release_date.slice(0, 4) : "—";

    const img = clone.querySelector("img");
    if (movie.poster_path) {
      img.src = `${IMG_SM}${movie.poster_path}`;
      img.alt = movie.title;
    } else {
      img.remove();
    }

    item.dataset.index = i;
    item.addEventListener("click", () => {
      getItems().forEach(el => el.classList.remove("active"));
      item.classList.add("active");
      activeIdx = i;
      openDetail(movie);
    });
    item.addEventListener("keydown", (e) => { if (e.key === "Enter") openDetail(movie); });

    frag.appendChild(clone);
  });

  resultsList.appendChild(frag);
  setResultCount(results.length);
}

//SEARCH
async function search(query) {
  if (query === "") {
    resultsList.textContent = "";
    setResultCount(0);
    showCacheBadge(false);
    return;
  }

  if (cache.has(query)) {
    showCacheBadge(true);
    renderResults(cache.get(query), query);
    return;
  }

  showCacheBadge(false);

  if (controller) controller.abort();
  controller = new AbortController();

  setLoading(true);

  try {
    const res = await fetch(
      `${BASE}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`,
      { signal: controller.signal }
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data    = await res.json();
    const results = data.results ?? [];

    cache.set(query, results);
    renderResults(results, query);

  } catch (err) {
    if (err.name === "AbortError") return;

    console.error("[search]", err);
    resultsList.textContent = "";
    const li = document.createElement("li");
    li.className = "no-results";
    li.textContent = "Failed to load results. Check your API key.";
    resultsList.appendChild(li);

  } finally {
    setLoading(false);
  }
}

//DEBOUNCE
function onInput(e) {
  const query = e.target.value.trim();
  clearBtn.hidden = query.length === 0;
  clearTimeout(timer);
  timer = setTimeout(() => search(query), 300);
}

function onClear() {
  input.value = "";
  clearBtn.hidden = true;
  resultsList.textContent = "";
  setResultCount(0);
  showCacheBadge(false);
  showEmptyState();
  input.focus();
}

//KEYBOARD NAVIGATION 
function getItems() {
  return Array.from(resultsList.querySelectorAll(".movie-item"));
}

function setActive(idx) {
  getItems().forEach((it, i) => it.classList.toggle("active", i === idx));
  const items = getItems();
  if (items[idx]) items[idx].scrollIntoView({ block: "nearest" });
}

function onKeydown(e) {
  const items = getItems();
  if (!items.length) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    activeIdx = Math.min(activeIdx + 1, items.length - 1);
    setActive(activeIdx);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    activeIdx = Math.max(activeIdx - 1, 0);
    setActive(activeIdx);
  } else if (e.key === "Enter" && activeIdx >= 0) {
    e.preventDefault();
    items[activeIdx].click();
  } else if (e.key === "Escape") {
    showEmptyState();
  }
}

//DETAIL PANE

function showEmptyState() {
  emptyState.classList.remove("hidden");
  detailView.classList.remove("visible");
}

function showDetailView() {
  emptyState.classList.add("hidden");
  detailView.classList.add("visible");
}

function setDetailLoading(id) {
  const el = document.getElementById(id);
  el.textContent = "";
  const s = document.createElement("span");
  s.className = "panel-loading";
  s.textContent = "Loading…";
  el.appendChild(s);
}

function setDetailError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = "";
  const s = document.createElement("span");
  s.className = "panel-error";
  s.textContent = `⚠ ${msg}`;
  el.appendChild(s);
}

async function openDetail(movie) {
  showDetailView();
  document.getElementById("detailTitle").textContent    = movie.title;
  document.getElementById("detailMeta").textContent     =
    [movie.release_date?.slice(0, 4),
     movie.vote_average ? `★ ${movie.vote_average.toFixed(1)}` : null
    ].filter(Boolean).join("  ·  ");

  document.getElementById("detailOverview").textContent =
    movie.overview || "No overview available.";

  const posterEl = document.getElementById("detailPoster");
  posterEl.textContent = "";
  if (movie.poster_path) {
    const img = document.createElement("img");
    img.src = `${IMG_LG}${movie.poster_path}`;
    img.alt = movie.title;
    posterEl.appendChild(img);
  }

  detailBackdrop.style.backgroundImage = movie.backdrop_path
    ? `url(${IMG_LG}${movie.backdrop_path})`
    : "none";

  document.getElementById("detailGenres").textContent = "";
  setDetailLoading("castContent");
  setDetailLoading("videosContent");

  const [detailsRes, creditsRes, videosRes] = await Promise.allSettled([
    fetch(`${BASE}/movie/${movie.id}?api_key=${API_KEY}`).then(r => r.json()),
    fetch(`${BASE}/movie/${movie.id}/credits?api_key=${API_KEY}`).then(r => r.json()),
    fetch(`${BASE}/movie/${movie.id}/videos?api_key=${API_KEY}`).then(r => r.json()),
  ]);

  if (detailsRes.status === "fulfilled") {
    const genreBox = document.getElementById("detailGenres");
    genreBox.textContent = "";
    const gf = new DocumentFragment();
    (detailsRes.value.genres ?? []).forEach(g => {
      const tag = document.createElement("span");
      tag.className = "genre-tag";
      tag.textContent = g.name;
      gf.appendChild(tag);
    });
    genreBox.appendChild(gf);
  }

  if (creditsRes.status === "fulfilled") {
    const cast  = (creditsRes.value.cast ?? []).slice(0, 8);
    const castEl = document.getElementById("castContent");
    castEl.textContent = "";

    if (cast.length === 0) {
      castEl.textContent = "No cast data.";
    } else {
      const cf = new DocumentFragment();
      cast.forEach(p => {
        const div = document.createElement("div");
        div.className = "cast-member";
        div.textContent = p.name;
        if (p.character) {
          const ch = document.createElement("div");
          ch.className = "cast-char";
          ch.textContent = p.character;
          div.appendChild(ch);
        }
        cf.appendChild(div);
      });
      castEl.appendChild(cf);
    }
  } else {
    setDetailError("castContent", "Could not load cast.");
  }

  if (videosRes.status === "fulfilled") {
    const trailers = (videosRes.value.results ?? [])
      .filter(v => v.site === "YouTube" && v.type === "Trailer")
      .slice(0, 5);
    const vidEl = document.getElementById("videosContent");
    vidEl.textContent = "";

    if (trailers.length === 0) {
      vidEl.textContent = "No trailers available.";
    } else {
      const vf = new DocumentFragment();
      trailers.forEach(t => {
        const a = document.createElement("a");
        a.className = "trailer-link";
        a.href      = `https://www.youtube.com/watch?v=${t.key}`;
        a.target    = "_blank";
        a.rel       = "noopener noreferrer";
        a.textContent = t.name || "Watch Trailer";
        vf.appendChild(a);
      });
      vidEl.appendChild(vf);
    }
  } else {
    setDetailError("videosContent", "Could not load trailers.");
  }
}

//ACTIONS
input.addEventListener("input",   onInput);
input.addEventListener("keydown", onKeydown);
clearBtn.addEventListener("click", onClear);
