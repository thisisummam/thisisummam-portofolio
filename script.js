(function (root) {
  var data = root.PORTFOLIO;
  if (!data) return;

  var EASE_MS = 0;

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function fieldScore(hay, q) {
    if (!hay || !q) return 0;
    if (hay === q) return 100;
    var best = 0;
    if (hay.indexOf(q) === 0) best = 80;
    var idx = hay.indexOf(q);
    if (idx > 0 && hay.charAt(idx - 1) === " ") best = Math.max(best, 74);
    var parts = hay.split(" ");
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (part === q) best = Math.max(best, 92);
      else if (q.length >= 2 && part.indexOf(q) === 0) best = Math.max(best, 64);
    }
    return best;
  }

  function prepEntry(entry) {
    entry.nTitle = norm(entry.title);
    entry.nCategory = norm(entry.category);
    entry.nDesc = norm(entry.description);
    var keys = (entry.keywords || []).concat(entry.aliases || []);
    entry.nKeys = keys.map(norm).filter(Boolean);
    entry.nTags = (entry.tags || []).map(norm).filter(Boolean);
    return entry;
  }

  var entries = data.entries.map(prepEntry);
  var byId = new Map();
  entries.forEach(function (entry) {
    byId.set(entry.id, entry);
  });

  var suggestions = data.suggestions.map(function (item, index) {
    return {
      label: item.label,
      category: item.category,
      index: index,
      nLabel: norm(item.label),
      nKeys: (item.keywords || []).map(norm).filter(Boolean),
    };
  });

  function scoreEntry(entry, q) {
    if (!q) return 0;
    var best = fieldScore(entry.nTitle, q);
    best = Math.max(best, Math.round(fieldScore(entry.nCategory, q) * 0.96));
    for (var i = 0; i < entry.nKeys.length; i++) best = Math.max(best, fieldScore(entry.nKeys[i], q));
    for (var t = 0; t < entry.nTags.length; t++) best = Math.max(best, fieldScore(entry.nTags[t], q));
    var desc = fieldScore(entry.nDesc, q);
    if (desc) best = Math.max(best, Math.min(48, desc));
    return best;
  }

  function searchEntries(raw) {
    var q = norm(raw);
    if (!q) return [];
    var found = [];
    for (var i = 0; i < entries.length; i++) {
      var score = scoreEntry(entries[i], q);
      if (score > 0) found.push({ entry: entries[i], score: score });
    }
    found.sort(function (a, b) {
      return b.score - a.score || a.entry.title.localeCompare(b.entry.title);
    });
    return found;
  }

  function suggestScore(item, q) {
    var best = 0;
    if (item.nLabel === q) best = 100;
    else if (item.nLabel.indexOf(q) === 0) best = 90;
    else if (fieldScore(item.nLabel, q) >= 70) best = 80;
    for (var i = 0; i < item.nKeys.length; i++) {
      var key = item.nKeys[i];
      if (key === q || key.indexOf(q) === 0) best = Math.max(best, 90);
      else if (fieldScore(key, q) >= 70) best = Math.max(best, 80);
    }
    return best;
  }

  function matchSuggestions(raw) {
    var q = norm(raw);
    if (!q) return [];
    var out = [];
    var seen = new Set();
    suggestions.forEach(function (item) {
      var score = suggestScore(item, q);
      if (!score || seen.has(item.nLabel)) return;
      seen.add(item.nLabel);
      out.push({ label: item.label, category: item.category, score: score, index: item.index });
    });
    entries.forEach(function (entry, index) {
      if (seen.has(entry.nTitle)) return;
      var score = 0;
      if (fieldScore(entry.nTitle, q) >= 80) score = 90;
      else {
        for (var i = 0; i < entry.nKeys.length; i++) {
          if (fieldScore(entry.nKeys[i], q) >= 80) {
            score = 84;
            break;
          }
        }
      }
      if (!score) return;
      seen.add(entry.nTitle);
      out.push({ label: entry.title, category: entry.category, score: score, index: 500 + index });
    });
    out.sort(function (a, b) {
      return b.score - a.score || a.index - b.index;
    });
    return out.slice(0, 8);
  }

  function ageOn(iso, now) {
    var parts = String(iso).split("-");
    var dob = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var age = now.getFullYear() - dob.getFullYear();
    var month = now.getMonth() - dob.getMonth();
    if (month < 0 || (month === 0 && now.getDate() < dob.getDate())) age -= 1;
    return age;
  }

  root.__portfolioEngine = {
    norm: norm,
    searchEntries: searchEntries,
    matchSuggestions: matchSuggestions,
    ageOn: ageOn,
  };

  if (typeof document === "undefined") return;

  var person = data.person;
  var app = document.getElementById("app");
  var input = document.getElementById("q");
  var form = document.getElementById("search-form");
  var suggest = document.getElementById("suggest");
  var clearBtn = document.getElementById("clear");
  var resultsEl = document.getElementById("results");
  var detailEl = document.getElementById("detail");
  var chipsEl = document.getElementById("chips");
  var searchWrap = document.getElementById("search-wrap");
  var lightBtn = document.getElementById("theme-light");
  var darkBtn = document.getElementById("theme-dark");
  var heroAvatar = document.querySelector(".hero-avatar");
  var themeSwitch = document.querySelector(".theme-switch");
  var brandEl = document.getElementById("brand");
  var brandAvatar = document.querySelector(".brand-avatar");
  var brandName = document.querySelector(".brand-name");
  var glideTimer = 0;
  var active = -1;
  var currentQuery = "";
  var currentId = "";
  var canHistoryBack = false;
  var ageTimer = 0;

  var hasBooted = false;
  var lastClickSoundAt = 0;
  var audioUnlocked = false;
  var pendingAppear = false;

  var clickAudio = new Audio("click.mp3");
  clickAudio.preload = "auto";
  var whooshAudio = new Audio("whoosh.mp3");
  whooshAudio.preload = "auto";
  var appearAudio = new Audio("appear.mp3");
  appearAudio.preload = "auto";

  var allAudio = [clickAudio, whooshAudio, appearAudio];

  function preloadAllAudio() {
    allAudio.forEach(function (audio) {
      try {
        audio.load();
      } catch (err) {
        /* ignore load errors */
      }
    });
  }

  function unlockAllAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;

    if (heroAvatar) {
      heroAvatar.classList.add("is-interactive");
    }

    allAudio.forEach(function (audio) {
      try {
        var wasMuted = audio.muted;
        audio.muted = true;
        var p = audio.play();
        if (p && typeof p.then === "function") {
          p.then(function () {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = wasMuted;
          }).catch(function () {
            audio.muted = wasMuted;
          });
        } else {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = wasMuted;
        }
      } catch (err) {
        /* ignore unlock errors */
      }
    });

    if (pendingAppear) {
      pendingAppear = false;
      playAppear();
    }
  }

  preloadAllAudio();

  ["pointerdown", "keydown", "touchstart", "click"].forEach(function (evtName) {
    document.addEventListener(evtName, unlockAllAudio, {
      capture: true,
      once: true,
      passive: true,
    });
  });

  function playSound(audio, clone, onBlocked) {
    if (!audio) return;
    try {
      var sound = clone && audioUnlocked ? audio.cloneNode() : audio;
      sound.currentTime = 0;
      var p = sound.play();
      if (p && typeof p.catch === "function") {
        p.catch(function (err) {
          if (typeof onBlocked === "function") onBlocked(err);
        });
      }
    } catch (err) {
      if (typeof onBlocked === "function") onBlocked(err);
    }
  }

  function playClick() {
    var now = Date.now();
    if (now - lastClickSoundAt < 50) return;
    lastClickSoundAt = now;
    playSound(clickAudio, true);
  }

  function playWhoosh() {
    playSound(whooshAudio, false);
  }

  function playAppear() {
    playSound(appearAudio, false, function () {
      pendingAppear = true;
    });
  }

  var ICO = {
    back: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M14 5h5v5M19 5l-9 9"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
  };

  var SOCIAL_ICO = {
    Instagram:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.2" cy="6.8" r="0.9" fill="currentColor"/></svg>',
    TikTok:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M14 4c.4 2.4 1.8 4 4.2 4.3v2.4c-1.5 0-2.9-.5-4.2-1.4v6.2a5.6 5.6 0 1 1-5.6-5.6c.3 0 .7 0 1 .1v2.6a3 3 0 1 0 2.1 2.9V4H14z"/></svg>',
    YouTube:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 9.5v5l4.5-2.5L11 9.5z" fill="currentColor"/></svg>',
    Roblox:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M6.87 3.12 L20.88 6.87 L17.13 20.88 L3.12 17.13 Z M10.44 9.31 L14.69 10.44 L13.56 14.69 L9.31 13.56 Z"/></svg>',
    Email:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    GitHub:
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 3.2a8.8 8.8 0 0 0-2.8 17.1c.4.1.6-.2.6-.4v-1.5c-2.5.5-3-1.1-3-1.1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.2 1.9.9 2.4.7.1-.5.3-.9.5-1.1-2-.2-4.1-1-4.1-4.4 0-1 .3-1.8.9-2.4-.1-.2-.4-1.2.1-2.4 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.2.2 2.2.1 2.4.6.6.9 1.4.9 2.4 0 3.4-2.1 4.2-4.1 4.4.3.3.6.8.6 1.6v2.3c0 .2.2.5.6.4A8.8 8.8 0 0 0 12 3.2z"/></svg>',
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      if (ch === "&") return "\u0026amp;";
      if (ch === "<") return "\u0026lt;";
      if (ch === ">") return "\u0026gt;";
      if (ch === '"') return "\u0026quot;";
      return "\u0026#39;";
    });
  }

  function highlight(text, query) {
    var raw = String(text);
    var q = query.trim();
    if (!q) return escapeHtml(raw);
    var idx = raw.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return escapeHtml(raw);
    return (
      escapeHtml(raw.slice(0, idx)) +
      "<mark>" +
      escapeHtml(raw.slice(idx, idx + q.length)) +
      "</mark>" +
      escapeHtml(raw.slice(idx + q.length))
    );
  }

  function clip(value, max) {
    var text = String(value || "").replace(/\s+/g, " ").trim();
    if (text.length <= max) return text;
    return text.slice(0, max - 1).trim() + "…";
  }

  function safeHref(href) {
    if (!href) return "";
    if (href.indexOf("mailto:") === 0) {
      return /^mailto:[^\s]+$/.test(href) ? href : "";
    }
    try {
      var url = new URL(href);
      if (url.protocol === "https:" || url.protocol === "http:") return href;
    } catch (err) {
      return "";
    }
    return "";
  }

  function markFor(item) {
    var note = norm(item.note || "");
    var label = norm(item.label || "");
    var href = norm(item.href || "");
    if (note.indexOf("youtu") !== -1 || label === "youtube" || href.indexOf("youtu") !== -1) return "YT";
    if (label.indexOf("instagram") === 0 || note.indexOf("instagram") !== -1 || href.indexOf("instagram") !== -1) return "IG";
    if (note.indexOf("roblox") !== -1 || href.indexOf("roblox") !== -1) return "RBX";
    if (label.indexOf("tiktok") === 0 || href.indexOf("tiktok") !== -1) return "TT";
    return "WEB";
  }

  var prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function syncScrollHeader() {
    var scrolled = app.dataset.view !== "home" && (root.scrollY || 0) > 12;
    app.classList.toggle("is-scrolled", scrolled);
  }

  function resetGlideStyles(el) {
    if (!el) return;
    el.style.transition = "";
    el.style.transform = "";
    el.style.transformOrigin = "";
    el.style.willChange = "";
    el.style.position = "";
    el.style.zIndex = "";
  }

  function glideElement(el, firstRect, lastRect, zoom, scaleRatio, preservePosition) {
  if (!el || !firstRect || !lastRect || !lastRect.width || !lastRect.height) return;

  var dx =
    (firstRect.left + firstRect.width / 2 - (lastRect.left + lastRect.width / 2)) /
    zoom;
  var dy =
    (firstRect.top + firstRect.height / 2 - (lastRect.top + lastRect.height / 2)) /
    zoom;

  var useScale = typeof scaleRatio === "number" && isFinite(scaleRatio) && scaleRatio !== 1;
  var fromTransform =
    "translate3d(" + dx + "px, " + dy + "px, 0)" +
    (useScale ? " scale(" + scaleRatio + ")" : "");

  if (!preservePosition) {
    el.style.position = "relative";
  }
  el.style.zIndex = "20";
  el.style.willChange = "transform";
  el.style.transformOrigin = "center center";
  el.style.transition = "none";
  el.style.transform = fromTransform;
  el.getBoundingClientRect();

  el.style.transition = "transform 480ms var(--ease)";
  el.style.transform = "translate3d(0, 0, 0) scale(1)";
}

  function setView(view) {
    
    var prevView = app.dataset.view;
    var movedCenterTop =
      (prevView === "home" && view !== "home") ||
      (prevView !== "home" && view === "home");
    var shouldGlide = !prefersReduced && movedCenterTop && prevView !== view;

    var firstSearchRect = shouldGlide ? searchWrap.getBoundingClientRect() : null;
    var firstBrandRect = shouldGlide && brandName ? brandName.getBoundingClientRect() : null;
    var firstBrandFont =
      shouldGlide && brandName
        ? parseFloat(window.getComputedStyle(brandName).fontSize) || 0
        : 0;
    var sourceAvatar = prevView === "home" ? heroAvatar : brandAvatar;
    var firstAvatarRect = shouldGlide && sourceAvatar ? sourceAvatar.getBoundingClientRect() : null;
    var firstThemeRect = shouldGlide && themeSwitch ? themeSwitch.getBoundingClientRect() : null;

    if (glideTimer) {
      window.clearTimeout(glideTimer);
      glideTimer = 0;
    }
    resetGlideStyles(searchWrap);
    resetGlideStyles(themeSwitch);
    resetGlideStyles(brandName);
    resetGlideStyles(heroAvatar);
    resetGlideStyles(brandAvatar);

    app.dataset.view = view;
    resultsEl.hidden = view !== "results";
    detailEl.hidden = view !== "detail";
    root.scrollTo(0, 0);
    syncScrollHeader();

    if (hasBooted && movedCenterTop) {
      playWhoosh();
    }

    if (shouldGlide) {
      var zoom = parseFloat(window.getComputedStyle(document.body).zoom) || 1;
      var targetAvatar = view === "home" ? heroAvatar : brandAvatar;
      var lastBrandRect = brandName ? brandName.getBoundingClientRect() : null;
      var lastBrandFont = brandName
        ? parseFloat(window.getComputedStyle(brandName).fontSize) || 0
        : 0;
      var brandRatio = firstBrandFont && lastBrandFont ? firstBrandFont / lastBrandFont : 1;

      var lastAvatarRect = targetAvatar ? targetAvatar.getBoundingClientRect() : null;
      var avatarRatio =
        firstAvatarRect && lastAvatarRect && lastAvatarRect.width
          ? firstAvatarRect.width / lastAvatarRect.width
          : 1;

      app.classList.add("is-gliding");

      glideElement(
  themeSwitch,
  firstThemeRect,
  themeSwitch ? themeSwitch.getBoundingClientRect() : null,
  zoom,
  1,
  view === "home"
);
      glideElement(searchWrap, firstSearchRect, searchWrap.getBoundingClientRect(), zoom, 1);
      glideElement(brandName, firstBrandRect, lastBrandRect, zoom, brandRatio);
      glideElement(targetAvatar, firstAvatarRect, lastAvatarRect, zoom, avatarRatio);

      glideTimer = window.setTimeout(function () {
	resetGlideStyles(themeSwitch);
        resetGlideStyles(searchWrap);
        resetGlideStyles(brandName);
        resetGlideStyles(heroAvatar);
        resetGlideStyles(brandAvatar);
        app.classList.remove("is-gliding");
        glideTimer = 0;
      }, 520);
    }
  }
  
  function syncClear() {
    clearBtn.hidden = input.value.length === 0;
  }

  function fitSuggestHeight() {
    if (suggest.hidden) return;
    var rect = suggest.getBoundingClientRect();
    var scale = parseFloat(window.getComputedStyle(document.body).zoom) || 1;
    var vh = root.innerHeight || document.documentElement.clientHeight || 720;
    var avail = Math.floor((vh - rect.top - 16) / scale);
    suggest.style.maxHeight = Math.max(120, Math.min(360, avail)) + "px";
  }

  function closeSuggest() {
    suggest.hidden = true;
    suggest.innerHTML = "";
    suggest.style.maxHeight = "";
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function syncActive(buttons) {
    for (var i = 0; i < buttons.length; i++) {
      var on = i === active;
      buttons[i].classList.toggle("is-active", on);
      buttons[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    if (active >= 0 && buttons[active]) {
      input.setAttribute("aria-activedescendant", buttons[active].id);
      if (buttons[active].scrollIntoView) buttons[active].scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function renderSuggestions(raw) {
    var items = matchSuggestions(raw);
    if (!items.length) {
      closeSuggest();
      return;
    }
    active = -1;
    suggest.innerHTML = items
      .map(function (item, index) {
        return (
          '<button type="button" class="suggest-opt" role="option" id="sug-' +
          index +
          '" data-label="' +
          escapeHtml(item.label) +
          '" data-index="' +
          index +
          '" aria-selected="false"><span class="sug-cat">' +
          escapeHtml(item.category) +
          '</span><span class="sug-label">' +
          highlight(item.label, raw) +
          "</span></button>"
        );
      })
      .join("");
    suggest.hidden = false;
    fitSuggestHeight();
    input.setAttribute("aria-expanded", "true");
  }

  function moveActive(dir) {
    var buttons = suggest.querySelectorAll("[data-label]");
    var n = buttons.length;
    if (!n) return;
    if (active === -1) active = dir > 0 ? 0 : n - 1;
    else active = Math.max(-1, Math.min(n - 1, active + dir));
    syncActive(buttons);
  }

  function writeUrl(view, q, id) {
    var url = new URL(root.location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    if (id) url.searchParams.set("id", id);
    else url.searchParams.delete("id");
    var state = { view: view, q: q || "", id: id || "" };
    var next = url.pathname + url.search;
    var cur = root.location.pathname + root.location.search;
    try {
      if (next === cur) root.history.replaceState(state, "", url);
      else root.history.pushState(state, "", url);
    } catch (err) {
      EASE_MS = 0;
    }
  }
  function setTitle(view, q, entry) {
    if (view === "detail" && entry) document.title = entry.title + " — Khairul Ummam";
    else if (view === "results" && q) document.title = q + " — Khairul Ummam";
    else document.title = "Khairul Ummam";
  }

  function showHome(push) {
    currentQuery = "";
    currentId = "";
    input.value = "";
    syncClear();
    closeSuggest();
    setView("home");
    setTitle("home", "", null);
    if (push) writeUrl("home", "", "");
  }

  function showResults(raw, push) {
    var q = String(raw || "");
    currentQuery = q;
    currentId = "";
    input.value = q;
    syncClear();
    closeSuggest();
    if (norm(q) === "overall" && byId.has("overall")) {
      openEntry("overall", push);
      return;
    }
    renderResults(q);
    setView("results");
    setTitle("results", q.trim(), null);
    if (push) writeUrl("results", q.trim(), "");
    if (resultsEl.scrollIntoView && app.dataset.view === "results") {
      /* keep the sticky search in place; only the panel scrolls with the page */
    }
  }

  function openEntry(id, push) {
    var entry = byId.get(id);
    if (!entry) return;
    currentId = id;
    closeSuggest();
    renderDetail(entry);
    setView("detail");
    setTitle("detail", currentQuery, entry);
    if (push) {
      writeUrl("detail", currentQuery.trim(), id);
      canHistoryBack = true;
    }
  }

  function renderResults(raw) {
    var q = raw.trim();
    var nq = norm(q);
    var found = nq ? searchEntries(q) : [];
    if (!found.length) {
      resultsEl.innerHTML =
        '<div class="empty"><p class="empty-title">No results found for "' +
        escapeHtml(q) +
        '".</p><p class="empty-hint">Try another keyword — Profil, Roblox, Video, Pendidikan, or Kontak.</p></div>';
      return;
    }
    var cards = found
      .map(function (row) {
        var entry = row.entry;
        var tags = (entry.tags || [])
          .slice(0, 3)
          .map(function (tag) {
            return '<span class="tag">' + escapeHtml(tag) + "</span>";
          })
          .join("");
        return (
          '<article class="result"><button type="button" class="result-hit" data-id="' +
          escapeHtml(entry.id) +
          '"><span class="kicker">' +
          escapeHtml(entry.category) +
          '</span><span class="result-title">' +
          escapeHtml(entry.title) +
          '</span><span class="result-desc">' +
          escapeHtml(clip(entry.description, 180)) +
          '</span><span class="tags">' +
          tags +
          "</span></button></article>"
        );
      })
      .join("");
    var noun = found.length === 1 ? "result" : "results";
    resultsEl.innerHTML =
      '<h2 class="result-count">' + found.length + " " + noun + "</h2><div class=\"result-list\">" + cards + "</div>";
  }

  function renderDetail(entry) {
    detailEl.innerHTML =
      '<button type="button" class="back" data-back>' +
      ICO.back +
      'Back to results</button><article class="sheet"><p class="sheet-kicker">' +
      escapeHtml(entry.category) +
      "</p><h2 class=\"sheet-title\">" +
      escapeHtml(entry.title) +
      "</h2>" +
      (entry.year ? '<p class="year-note">' + escapeHtml(entry.year) + "</p>" : "") +
      renderBody(entry) +
      "</article>";
  }

  function renderBody(entry) {
    if (entry.template === "biodata") return renderBiodata();
    if (entry.template === "prose") return '<p class="prose" lang="id">' + escapeHtml(entry.body || "") + "</p>";
    if (entry.template === "timeline") return renderTimeline(entry);
    if (entry.template === "skills") return renderSkills(entry);
    if (entry.template === "links") return renderLinks(entry);
    if (entry.template === "records") return renderRecords(entry);
    if (entry.template === "certs") return renderCerts(entry);
    if (entry.template === "social") return renderSocial(entry);
    if (entry.template === "contact") return renderContact(entry);
    if (entry.template === "overall") return renderOverall();
    return "";
  }

  function renderOverall() {
    var sections = [
      "profil-biodata",
      "profil-about",
      "profil-education",
      "skills",
      "work-roblox",
      "work-web",
      "work-youtube",
      "work-reels",
      "work-speaking",
      "exp-org",
      "exp-freelance",
      "exp-certs",
      "social",
      "contact",
    ];
    return (
      '<div class="overall-wrap">' +
      sections
        .map(function (id) {
          var item = byId.get(id);
          if (!item) return "";
          return (
            '<section class="overall-section">' +
            '<p class="sheet-kicker">' +
            escapeHtml(item.category) +
            "</p>" +
            '<h3 class="overall-title">' +
            escapeHtml(item.title) +
            "</h3>" +
            (item.year ? '<p class="year-note">' + escapeHtml(item.year) + "</p>" : "") +
            renderBody(item) +
            "</section>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderBiodata() {
    var age = ageOn(person.dobIso, new Date());
    return (
      '<dl class="facts"><dt>Full name</dt><dd>' +
      escapeHtml(person.fullName) +
      "</dd><dt>Date of birth</dt><dd>" +
      escapeHtml(person.dobLabel) +
      "</dd><dt>Age</dt><dd>" +
      escapeHtml(String(age)) +
      "</dd><dt>Domicile</dt><dd>" +
      escapeHtml(person.domicile) +
      "</dd></dl>"
    );
  }

  function renderTimeline(entry) {
    return (
      '<ol class="timeline">' +
      (entry.items || [])
        .map(function (item) {
          var inner =
            '<span class="tl-years">' +
            escapeHtml(item.years) +
            '</span><span class="tl-title">' +
            escapeHtml(item.title) +
            "</span>" +
            (item.note ? '<span class="tl-note">' + escapeHtml(item.note) + "</span>" : "");
          if (item.id && item.id !== entry.id && byId.has(item.id)) {
            return '<li><button type="button" class="tl-btn" data-open="' + escapeHtml(item.id) + '">' + inner + "</button></li>";
          }
          return "<li>" + inner + "</li>";
        })
        .join("") +
      "</ol>"
    );
  }

  function renderSkills(entry) {
    return (
      '<div class="skill-grid">' +
      (entry.items || [])
        .map(function (item) {
          return '<div class="skill-card">' + escapeHtml(item.name) + "</div>";
        })
        .join("") +
      "</div>"
    );
  }

  function renderLinks(entry) {
    var dense = entry.dense ? " is-dense" : "";
    return (
      '<div class="link-grid' +
      dense +
      '">' +
      (entry.items || [])
        .map(function (item) {
          var href = safeHref(item.href);
          return (
            '<a class="link-card" href="' +
            escapeHtml(href) +
            '" target="_blank" rel="noopener noreferrer"><span class="format-mark">' +
            escapeHtml(markFor(item)) +
            '</span><span class="link-copy"><span class="link-label">' +
            escapeHtml(item.label) +
            '</span><span class="link-note">' +
            escapeHtml(item.note || "") +
            '</span></span><span class="link-go">' +
            ICO.ext +
            "</span></a>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderRecords(entry) {
    return (
      '<div class="record-list">' +
      (entry.items || [])
        .map(function (item) {
          var linksHtml = "";
          if (item.links && item.links.length) {
            linksHtml =
              '<div class="link-grid record-links">' +
              item.links
                .map(function (link) {
                  var href = safeHref(link.href);
                  if (!href) return "";
                  return (
                    '<a class="link-card" href="' +
                    escapeHtml(href) +
                    '" target="_blank" rel="noopener noreferrer"><span class="format-mark">' +
                    escapeHtml(markFor(link)) +
                    '</span><span class="link-copy"><span class="link-label">' +
                    escapeHtml(link.label) +
                    '</span><span class="link-note">' +
                    escapeHtml(link.note || "") +
                    '</span></span><span class="link-go">' +
                    ICO.ext +
                    "</span></a>"
                  );
                })
                .join("") +
              "</div>";
          }
          return (
            '<article class="record"><h3 class="record-title">' +
            escapeHtml(item.title) +
            "</h3>" +
            (item.meta ? '<p class="record-meta">' + escapeHtml(item.meta) + "</p>" : "") +
            (item.text ? '<p class="record-text">' + escapeHtml(item.text) + "</p>" : "") +
            linksHtml +
            "</article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderCerts(entry) {
    return (
      '<div class="cert-list">' +
      (entry.items || [])
        .map(function (item) {
          var href = safeHref(item.href);
          var body = '<span><span class="cert-title">' + escapeHtml(item.title) + "</span>";
          if (!href) body += '<p class="cert-miss">Link not available.</p>';
          body += "</span>";
          if (!href) return '<article class="cert">' + body + "</article>";
          return (
            '<a class="cert" href="' +
            escapeHtml(href) +
            '" target="_blank" rel="noopener noreferrer">' +
            body +
            '<span class="cert-go">' +
            ICO.ext +
            "</span></a>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderSocial(entry) {
    return (
      '<div class="social-grid">' +
      (entry.items || [])
        .map(function (item) {
          var icon = SOCIAL_ICO[item.label] || "";
          return (
            '<a class="social-card" href="' +
            escapeHtml(safeHref(item.href)) +
            '" target="_blank" rel="noopener noreferrer"><span class="social-icon">' +
            icon +
            '</span><span class="social-copy"><span class="social-label">' +
            escapeHtml(item.label) +
            '</span><span class="social-note">' +
            escapeHtml(item.note || "") +
            "</span></span></a>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderContact(entry) {
    return (
      '<div class="social-grid">' +
      (entry.items || [])
        .map(function (item) {
          var href = safeHref(item.href);
          var external = href.indexOf("http") === 0;
          var icon = SOCIAL_ICO[item.label] || "";
          return (
            '<a class="social-card" href="' +
            escapeHtml(href) +
            '"' +
            (external ? ' target="_blank" rel="noopener noreferrer"' : "") +
            '><span class="social-icon">' +
            icon +
            '</span><span class="social-copy"><span class="social-label">' +
            escapeHtml(item.label) +
            '</span><span class="social-note">' +
            escapeHtml(item.note || "") +
            "</span></span></a>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function applyFromUrl() {
    var params = new URLSearchParams(root.location.search);
    var q = params.get("q") || "";
    var id = params.get("id") || "";
    currentQuery = q;
    input.value = q;
    syncClear();
    closeSuggest();
    if (id && byId.has(id)) {
      currentId = id;
      renderDetail(byId.get(id));
      setView("detail");
      setTitle("detail", q, byId.get(id));
      return;
    }
    currentId = "";
    if (q.trim()) {
      renderResults(q);
      setView("results");
      setTitle("results", q.trim(), null);
      return;
    }
    setView("home");
    setTitle("home", "", null);
  }

  function backToResults() {
    if (canHistoryBack) {
      canHistoryBack = false;
      root.history.back();
      return;
    }
    if (currentQuery.trim()) showResults(currentQuery, true);
    else showHome(true);
  }

  function chooseSuggestion(label) {
    input.value = label;
    syncClear();
    showResults(label, true);
  }

  function syncTheme() {
    var light = document.documentElement.classList.contains("light");
    lightBtn.classList.toggle("is-active", light);
    darkBtn.classList.toggle("is-active", !light);
    lightBtn.setAttribute("aria-pressed", light ? "true" : "false");
    darkBtn.setAttribute("aria-pressed", light ? "false" : "true");
  }

  var isThemeTransitioning = false;

  function applyTheme(light) {
    document.documentElement.classList.toggle("light", light);
    try {
      root.localStorage.setItem("thisisummam-theme", light ? "light" : "dark");
    } catch (err) {
      /* storage unavailable */
    }
    syncTheme();
  }

  function getThemeOrigin(originEl, event) {
    if (event && event.detail > 0 && (event.clientX || event.clientY)) {
      return { x: event.clientX, y: event.clientY };
    }
    if (originEl && originEl.getBoundingClientRect) {
      var rect = originEl.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
    return { x: root.innerWidth / 2, y: root.innerHeight / 2 };
  }

  function spawnThemeWave(x, y, diameter, light) {
    var wave = document.createElement("div");
    wave.className = "theme-wave " + (light ? "is-light" : "is-dark");
    wave.setAttribute("aria-hidden", "true");
    wave.style.left = x + "px";
    wave.style.top = y + "px";
    wave.style.right = "auto";
    wave.style.bottom = "auto";
    wave.style.width = diameter + "px";
    wave.style.height = diameter + "px";
    document.documentElement.appendChild(wave);
    void wave.offsetWidth;
    wave.classList.add("is-running");
    root.setTimeout(function () {
      if (wave.parentNode) wave.parentNode.removeChild(wave);
    }, 900);
  }

  function setTheme(theme, originEl, event) {
    var light = theme === "light";
    var currentlyLight = document.documentElement.classList.contains("light");
    if (currentlyLight === light) return;
    if (isThemeTransitioning) return;

    var reduceMotion =
      root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      applyTheme(light);
      return;
    }

    var origin = getThemeOrigin(originEl, event);
    var vw = root.innerWidth || document.documentElement.clientWidth;
    var vh = root.innerHeight || document.documentElement.clientHeight;
    var maxRadius = Math.hypot(
      Math.max(origin.x, vw - origin.x),
      Math.max(origin.y, vh - origin.y)
    );
    var feather = Math.max(150, Math.min(300, Math.round(maxRadius * 0.24)));
    var endRadius = Math.ceil(maxRadius + feather);

    var docEl = document.documentElement;
    docEl.style.setProperty("--theme-x", origin.x + "px");
    docEl.style.setProperty("--theme-y", origin.y + "px");
    docEl.style.setProperty("--theme-feather", feather + "px");
    docEl.style.setProperty("--theme-end-r", endRadius + "px");

    var canViewTransition =
      typeof document.startViewTransition === "function" &&
      typeof root.CSS !== "undefined" &&
      typeof root.CSS.registerProperty === "function";

    if (canViewTransition) {
      isThemeTransitioning = true;
      docEl.classList.add("is-theme-switching");

      var transition;
      try {
        transition = document.startViewTransition(function () {
          applyTheme(light);
        });
      } catch (err) {
        docEl.classList.remove("is-theme-switching");
        isThemeTransitioning = false;
        applyTheme(light);
        return;
      }

      spawnThemeWave(origin.x, origin.y, endRadius * 2.1, light);

      transition.finished.finally(function () {
        docEl.classList.remove("is-theme-switching");
        isThemeTransitioning = false;
      });
      return;
    }

    // Fallback: radial gradient veil expanding smoothly from the button
    isThemeTransitioning = true;
    var veil = document.createElement("div");
    veil.className = "theme-fallback-veil " + (light ? "is-light" : "is-dark");
    veil.setAttribute("aria-hidden", "true");
    veil.style.left = origin.x + "px";
    veil.style.top = origin.y + "px";
    veil.style.right = "auto";
    veil.style.bottom = "auto";
    veil.style.width = endRadius * 2.2 + "px";
    veil.style.height = endRadius * 2.2 + "px";
    docEl.appendChild(veil);
    void veil.offsetWidth;
    veil.classList.add("is-running");
    spawnThemeWave(origin.x, origin.y, endRadius * 2.1, light);

    root.setTimeout(function () {
      applyTheme(light);
    }, 340);

    root.setTimeout(function () {
      if (veil.parentNode) veil.parentNode.removeChild(veil);
      isThemeTransitioning = false;
    }, 760);
  }

  function scheduleAge() {
    root.clearTimeout(ageTimer);
    var now = new Date();
    var next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    var wait = Math.max(1000, next.getTime() - now.getTime());
    ageTimer = root.setTimeout(function () {
      if (currentId === "profil-biodata") renderDetail(byId.get("profil-biodata"));
      scheduleAge();
    }, wait);
  }

  var CHIPS = ["Overall", "Profil", "Keahlian", "Roblox", "Video", "Pendidikan", "Kontak"];
  chipsEl.innerHTML = CHIPS.map(function (label) {
    return '<button type="button" class="format-btn" data-chip="' + escapeHtml(label) + '">' + escapeHtml(label) + "</button>";
  }).join("");

  chipsEl.addEventListener("click", function (event) {
    var button = event.target.closest("[data-chip]");
    if (!button) return;
    chooseSuggestion(button.getAttribute("data-chip"));
  });

  root.addEventListener("scroll", syncScrollHeader, { passive: true });
  root.addEventListener("resize", fitSuggestHeight);

  document.getElementById("brand").addEventListener("click", function () {
    showHome(true);
  });

  if (heroAvatar) {
    heroAvatar.addEventListener("mouseenter", function () {
      if (!audioUnlocked) {
        pendingAppear = true;
        return;
      }
      playAppear();
    });
    heroAvatar.addEventListener("mouseleave", function () {
      pendingAppear = false;
    });
  }

  clearBtn.addEventListener("click", function () {
    input.value = "";
    syncClear();
    closeSuggest();
    input.focus();
  });

  input.addEventListener("input", function () {
    syncClear();
    var q = input.value.trim();
    if (!q) {
      closeSuggest();
      return;
    }
    renderSuggestions(input.value);
  });

  input.addEventListener("keydown", function (event) {
    if (event.isComposing) return;
    var open = !suggest.hidden;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!open) {
        var q = input.value.trim();
        if (!q) return;
        renderSuggestions(input.value);
        if (suggest.hidden) return;
      }
      event.preventDefault();
      moveActive(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        closeSuggest();
      }
      return;
    }
    if (event.key === "Enter" && open && active >= 0) {
      var chosen = suggest.querySelector('[aria-selected="true"]');
      if (chosen) {
        event.preventDefault();
        chooseSuggestion(chosen.getAttribute("data-label"));
      }
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var q = input.value.trim();
    closeSuggest();
    if (!q) {
      showHome(true);
      return;
    }
    showResults(q, true);
  });

var suggestPointer = null;

  suggest.addEventListener("pointerdown", function (event) {
    var button = event.target.closest("[data-label]");
    if (!button) return;
    // Hanya preventDefault untuk mouse agar input tidak blur saat klik di desktop.
    // Untuk touch/pen, biarkan browser menangani scroll secara alami.
    if (event.pointerType === "mouse") {
      event.preventDefault();
    }
    suggestPointer = {
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
  });

  suggest.addEventListener("pointermove", function (event) {
    if (!suggestPointer) return;
    var dx = Math.abs(event.clientX - suggestPointer.x);
    var dy = Math.abs(event.clientY - suggestPointer.y);
    if (dx > 8 || dy > 8) {
      suggestPointer.moved = true;
    }
  });

  suggest.addEventListener("pointercancel", function () {
    suggestPointer = null;
  });

  suggest.addEventListener("click", function (event) {
    var button = event.target.closest("[data-label]");
    if (!button) return;
    if (suggestPointer && suggestPointer.moved) {
      suggestPointer = null;
      return;
    }
    suggestPointer = null;
    playClick();
    chooseSuggestion(button.getAttribute("data-label"));
  });

  var CLICKABLE_SELECTOR = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]';

  document.addEventListener("click", function (event) {
    if (!event.target || typeof event.target.closest !== "function") return;
    var clickable = event.target.closest(CLICKABLE_SELECTOR);
    if (!clickable) return;
    if (clickable.matches(":disabled, [aria-disabled='true']")) return;
    if (clickable.hasAttribute("data-label") && suggest.contains(clickable)) return;
    playClick();
  }, true);

  document.addEventListener("click", function (event) {
    if (!searchWrap.contains(event.target)) closeSuggest();
  });

  document.addEventListener("click", function (event) {
    if (!searchWrap.contains(event.target)) closeSuggest();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement === input) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    event.preventDefault();
    input.focus();
  });

  resultsEl.addEventListener("click", function (event) {
    var button = event.target.closest("[data-id]");
    if (!button) return;
    openEntry(button.getAttribute("data-id"), true);
  });

  detailEl.addEventListener("click", function (event) {
    if (event.target.closest("[data-back]")) {
      backToResults();
      return;
    }
    var button = event.target.closest("[data-open]");
    if (!button) return;
    openEntry(button.getAttribute("data-open"), true);
  });

  lightBtn.addEventListener("click", function (event) {
    setTheme("light", lightBtn, event);
  });
  darkBtn.addEventListener("click", function (event) {
    setTheme("dark", darkBtn, event);
  });

  root.addEventListener("popstate", function () {
    canHistoryBack = !!(root.history.state && root.history.state.view === "detail");
    applyFromUrl();
  });

  applyFromUrl();
  hasBooted = true;
  try {
    var params = new URLSearchParams(root.location.search);
    root.history.replaceState(
      {
        view: app.dataset.view,
        q: params.get("q") || "",
        id: params.get("id") || "",
      },
      "",
      root.location.href
    );
  } catch (err) {
    /* file:// may reject history updates */
  }
  syncTheme();
  scheduleAge();
  root.setTimeout(function () {
    app.classList.remove("is-booting");
  }, 420);
})(typeof window !== "undefined" ? window : globalThis);