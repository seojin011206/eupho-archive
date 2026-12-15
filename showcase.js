const archive = window.SHOWCASE_DATA;
const chapters = archive.chapters;
const stage = document.getElementById("showcase");
const stack = document.getElementById("disc-stack");
const status = document.getElementById("status");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let active = 0;
let selected = 0;
let timer = null;
let revealTimer = null;
let readerFrom = "stack";
let readerTarget = "series";
let lastWheel = 0;
let videoPlayer = null;
let videoEpoch = 0;
let youtubeApiPromise = null;

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const pad = number => String(number).padStart(2,"0");
const isDraft = value => String(value || "").trim().startsWith("[");
const displayText = value => `<span class="${isDraft(value) ? "draft-value" : ""}">${esc(value)}</span>`;
const articleUrl = chapter => `chapter.html#${encodeURIComponent(chapter.id)}`;

function textColor(hex) {
  const value = hex.replace("#", "");
  const rgb = [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const light = rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return light[0] * .2126 + light[1] * .7152 + light[2] * .0722 > .42 ? "#17282b" : "#f4f3ed";
}

function createStars() {
  let seed = 127;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 82; i++) {
    const star = document.createElement("i");
    star.style.setProperty("--left", `${(random() * 100).toFixed(2)}%`);
    star.style.setProperty("--top", `${(random() * 100).toFixed(2)}%`);
    star.style.setProperty("--size", `${random() > .87 ? 2 : 1}px`);
    star.style.setProperty("--opacity", `${(.18 + random() * .57).toFixed(2)}`);
    fragment.append(star);
  }
  $("star-field").append(fragment);
}

function createSpines() {
  stack.innerHTML = chapters.map((chapter, index) => {
    const ink = textColor(chapter.spineColor);
    return `<button class="disc" type="button" data-index="${index}" style="--spine-color:${esc(chapter.spineColor)};--spine-ink:${ink}" aria-label="${esc(chapter.koreanTitle)} 열기">
      <span class="disc-top" aria-hidden="true"><img src="${esc(chapter.cover)}" alt=""></span>
      <span class="disc-spine"><span class="disc-index">${pad(index + 1)}</span><img class="disc-logo" src="${esc(chapter.logo)}" alt="" aria-hidden="true"><span class="disc-title">${esc(chapter.japaneseTitle)}</span>${chapter.part ? `<span class="disc-part">${esc(chapter.part)}</span>` : `<span class="disc-mark">BD · ${pad(index + 1)}</span>`}</span>
      <span class="disc-side" aria-hidden="true"></span>
    </button>`;
  }).join("");
  $("index-ticks").innerHTML = chapters.map(() => "<span></span>").join("");
}

function createChapterTabs() {
  $("chapter-tabs").innerHTML = chapters.map((chapter, index) => `<button class="chapter-tab" type="button" role="tab" data-index="${index}" aria-selected="false" aria-label="${esc(chapter.koreanTitle)} 열기"><img src="assets/eupho-favicon.png" alt="" aria-hidden="true"><span class="chapter-tab-copy">${esc(chapter.japaneseTitle)}${chapter.part ? ` ${esc(chapter.part)}` : ""}<small>${pad(index + 1)} / ${esc(chapter.kind)}</small></span><span class="tab-dismiss" aria-hidden="true"></span></button>`).join("");
}

function refreshChapterTabs() {
  const current = stage.dataset.view === "stack" ? active : selected;
  $("chapter-tabs").querySelectorAll(".chapter-tab").forEach((tab, index) => {
    const chosen = index === current;
    tab.classList.toggle("is-active", chosen);
    tab.setAttribute("aria-selected", String(chosen));
    tab.querySelector(".tab-dismiss").textContent = chosen ? "×" : "";
  });
}

function relativePosition(index) {
  let offset = index - active;
  if (offset > chapters.length / 2) offset -= chapters.length;
  if (offset < -chapters.length / 2) offset += chapters.length;
  return offset;
}

/* ---------- 시간: 쿠미코의 3년을 따라가는 눈금과 계절 ---------- */
const TIME = {
  "season-one":       { when: "1학년 · 봄 – 여름",   season: "spring" },
  "season-two":       { when: "1학년 · 여름 – 졸업식", season: "autumn" },
  "liz-bluebird":     { when: "2학년 · 봄 – 여름",   season: "summer" },
  "finale-vow":       { when: "2학년 · 봄 – 가을",   season: "summer" },
  "ensemble-contest": { when: "2학년 · 겨울",        season: "winter" },
  "season-three":     { when: "3학년 · 봄 – 졸업",   season: "spring" },
  "final-front":      { when: "3학년 · 봄 – 여름",   season: "summer" },
  "final-back":       { when: "3학년 · 가을 – 졸업",  season: "autumn" }
};
const SEASON_TINT = { spring: "#3b2431", summer: "#12333a", autumn: "#3b2a16", winter: "#1c2a3f" };
let lastTimeIndex = -1;

function updateTimeline(index) {
  const chapter = chapters[index];
  const time = TIME[chapter.id] || {};
  $("time-range").value = String(index);
  $("time-fill").style.width = `${(index / (chapters.length - 1)) * 100}%`;
  $("time-ticks").querySelectorAll("i").forEach((tick, i) => tick.classList.toggle("passed", i <= index));
  stage.style.setProperty("--tint", SEASON_TINT[time.season] || SEASON_TINT.summer);
  stage.dataset.season = time.season || "";
  if (lastTimeIndex === index) return;
  $("time-year").textContent = chapter.year;
  $("time-text").textContent = time.when || "";
  if (lastTimeIndex >= 0 && !reducedMotion && $("time-label").animate) {
    const dir = index > lastTimeIndex ? 1 : -1;
    $("time-label").animate([{ opacity: 0, transform: `translateX(${dir * 10}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
  }
  lastTimeIndex = index;
}

function setActive(index) {
  active = (index + chapters.length) % chapters.length;
  updateTimeline(active);
  stack.querySelectorAll(".disc").forEach((disc, discIndex) => {
    const offset = relativePosition(discIndex);
    const visible = offset >= -1 && offset <= 2;
    disc.style.setProperty("--slot", offset);
    disc.style.zIndex = String(10 - Math.abs(offset));
    disc.classList.toggle("is-offstage", !visible);
    disc.classList.toggle("is-current", offset === 0);
    disc.tabIndex = visible ? 0 : -1;
    disc.setAttribute("aria-hidden", visible ? "false" : "true");
  });
  $("index-ticks").querySelectorAll("span").forEach((tick, i) => tick.classList.toggle("current", i === active));
  $("current-label").textContent = `${pad(active + 1)} / ${pad(chapters.length)}`;
  document.querySelector(".stack-caption").innerHTML = `SELECT A CHAPTER <span>—</span> ${pad(active + 1)} / ${pad(chapters.length)}`;
  refreshChapterTabs();
  status.textContent = `${active + 1}번, ${chapters[active].koreanTitle}`;
}

function stopCycle() {
  if (timer) clearInterval(timer);
  timer = null;
}

function startCycle() {
  stopCycle();
  if (reducedMotion || stage.dataset.view !== "stack" || document.hidden || stage.matches(":hover") || stage.contains(document.activeElement)) return;
  timer = setInterval(() => setActive(active + 1), 2900);
}

function populateDetail(chapter, index) {
  stage.style.setProperty("--issue-accent", chapter.accentColor);
  $("reveal-image").src = chapter.cover;
  $("reveal-activate").setAttribute("aria-label", `${chapter.koreanTitle} 내용 펼치기`);
  $("detail-cover").src = chapter.cover;
  $("detail-cover").alt = `${chapter.koreanTitle} 공식 이미지`;
  $("detail-logo").src = chapter.logo;
  $("detail-logo").alt = `${chapter.japaneseTitle} 공식 로고`;
  $("detail-kicker").textContent = `${chapter.kind}  /  ${chapter.year}  /  CHAPTER ${pad(index + 1)}`;
  $("detail-title").textContent = chapter.koreanTitle;
  $("detail-japanese").textContent = chapter.japaneseTitle + (chapter.part ? ` · ${chapter.part}` : "");
  $("detail-read").href = articleUrl(chapter);
  $("detail-read").setAttribute("aria-label", `${chapter.articleName || chapter.koreanTitle}의 이야기와 감상 더 자세히 보기`);
  $("cover-caption").textContent = chapter.imageNote;
  $("detail-count").textContent = `${pad(index + 1)} / ${pad(chapters.length)}`;
  $("detail-media-index").textContent = `${pad(index + 1)} / ${pad(chapters.length)}`;
  $("detail-media-kind").textContent = `${chapter.kind} · ${chapter.year} · ${chapter.videoLabel}`;
  $("detail-media-title").textContent = chapter.koreanTitle;
  $("detail-video-link").href = `https://www.youtube.com/watch?v=${chapter.videoId}`;
}

const embedBlocked = window.self !== window.top;

function videoFrame(chapter) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(chapter.videoId || "")) return `<div class="video-placeholder">공식 영상 링크를 여기에 연결해 주세요.</div>`;
  if (embedBlocked) return `<a class="video-poster" href="https://www.youtube.com/watch?v=${esc(chapter.videoId)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(chapter.koreanTitle)} ${esc(chapter.videoLabel)} 유튜브에서 보기"><img src="${esc(chapter.cover)}" alt=""><span class="video-play" aria-hidden="true">▶</span><span class="video-note">YouTube에서 재생 ↗</span></a>`;
  const origin = encodeURIComponent(location.origin);
  return `<iframe src="https://www.youtube-nocookie.com/embed/${esc(chapter.videoId)}?autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1&origin=${origin}" title="${esc(chapter.koreanTitle)} ${esc(chapter.videoLabel)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
}

function stopVideo() {
  videoEpoch++;
  if (videoPlayer) {
    try { videoPlayer.destroy(); } catch (_) { /* The iframe may already be gone. */ }
    videoPlayer = null;
  }
}

function loadYouTubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("YouTube API timed out")), 15000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => { clearTimeout(timeout); reject(new Error("YouTube API unavailable")); };
    document.head.append(script);
  }).catch(error => { youtubeApiPromise = null; throw error; });
  return youtubeApiPromise;
}

function startVideo(container) {
  const iframe = $(container).querySelector("iframe");
  if (!iframe) return;
  const epoch = ++videoEpoch;
  loadYouTubeAPI().then(YT => {
    if (epoch !== videoEpoch || !iframe.isConnected) return;
    videoPlayer = new YT.Player(iframe, { events: {
      onReady: event => {
        if (epoch !== videoEpoch) return;
        event.target.mute();
        event.target.playVideo();
      },
      onAutoplayBlocked: () => {
        status.textContent = "브라우저가 자동 재생을 제한했습니다. 영상의 재생 버튼을 눌러 주세요.";
      }
    }});
  }).catch(() => { /* The iframe's autoplay URL remains available. */ });
}

/* ---------- motion: 책등 → 표지 → 패널로 이어지는 전환 ---------- */
const EASE = "cubic-bezier(.22,1,.36,1)";
let caseFlight = null;

function discRectFor(index) {
  const disc = stack.querySelector(`.disc[data-index="${index}"]`);
  const visible = disc && !disc.classList.contains("is-offstage");
  const source = visible ? disc : stack.querySelector(".disc.is-current");
  return source ? source.getBoundingClientRect() : null;
}

function flyCaseFromSpine(from) {
  const box = document.querySelector(".reveal-case");
  if (reducedMotion || !from || !box.animate) return;
  box.style.animation = "none";
  box.style.transform = "translateY(0) rotateY(-8deg) scale(1)";
  box.style.opacity = "1";
  const to = box.getBoundingClientRect();
  box.style.transform = "";
  box.style.opacity = "";
  if (!to.width || !to.height) { box.style.animation = ""; return; }
  const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
  const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
  const sx = from.width / to.width;
  const sy = Math.max(from.height / to.height, .06);
  caseFlight = box.animate([
    { transform: `translate(${dx}px, ${dy}px) rotateX(62deg) scale(${sx}, ${sy})`, opacity: .9, offset: 0 },
    { transform: `translate(${dx * .3}px, ${dy * .3 - 24}px) rotateX(14deg) rotateY(-16deg) scale(${(sx + 1) / 2})`, opacity: 1, offset: .5 },
    { transform: "translateY(0) rotateY(-8deg) scale(1)", opacity: 1 }
  ], { duration: 640, easing: EASE, fill: "forwards" });
}

function settleCase() {
  const box = document.querySelector(".reveal-case");
  if (caseFlight) { caseFlight.cancel(); caseFlight = null; }
  box.style.animation = "";
}

function flyCoverIntoPanel(fromImg) {
  const target = $("detail-cover");
  if (reducedMotion || !fromImg || !fromImg.getBoundingClientRect().width) return;
  const from = fromImg.getBoundingClientRect();
  const ghost = document.createElement("img");
  ghost.src = fromImg.currentSrc || fromImg.src;
  ghost.alt = "";
  ghost.className = "cover-ghost";
  Object.assign(ghost.style, { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px" });
  document.body.append(ghost);
  target.style.opacity = "0";
  const start = performance.now(), duration = 620;
  const ease = t => 1 - Math.pow(1 - t, 4);
  function frame(now) {
    const t = Math.min(1, (now - start) / duration), e = ease(t);
    const to = target.getBoundingClientRect();
    ghost.style.left = from.left + (to.left - from.left) * e + "px";
    ghost.style.top = from.top + (to.top - from.top) * e + "px";
    ghost.style.width = from.width + (to.width - from.width) * e + "px";
    ghost.style.height = from.height + (to.height - from.height) * e + "px";
    ghost.style.objectPosition = `50% ${50 - 11 * e}%`;
    if (t < 1 && stage.dataset.view === "detail") requestAnimationFrame(frame);
    else { target.style.opacity = ""; ghost.remove(); }
  }
  requestAnimationFrame(frame);
}

function openCoverDetail() {
  if (stage.dataset.view !== "cover") return;
  stopVideo();
  const coverImg = $("reveal-image");
  settleCase();
  $("detail-video").innerHTML = videoFrame(chapters[selected]);
  stage.dataset.view = "detail";
  flyCoverIntoPanel(coverImg);
  $("reveal-scene").setAttribute("aria-hidden", "true");
  $("detail-scene").setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => startVideo("detail-video"));
  $("detail-close").focus();
  status.textContent = `${chapters[selected].koreanTitle} 영상과 상세 내용이 열렸습니다`;
}

function openChapter(index, expandImmediately = false) {
  if (stage.dataset.view === "opening") return;
  if (revealTimer) clearTimeout(revealTimer);
  stopCycle();
  stopVideo();
  $("detail-video").innerHTML = "";
  $("reader-scene").setAttribute("aria-hidden", "true");
  $("reader-scroll").innerHTML = "";
  const spineRect = expandImmediately ? null : discRectFor(index);
  selected = index;
  setActive(index);
  const chapter = chapters[index];
  populateDetail(chapter, index);
  stage.dataset.view = expandImmediately ? "cover" : "opening";
  $("reveal-scene").setAttribute("aria-hidden", "false");
  $("detail-scene").setAttribute("aria-hidden", "true");
  if (expandImmediately) {
    history.replaceState(null, "", `${location.pathname}#${chapter.id}`);
    openCoverDetail();
    return;
  }
  status.textContent = `${chapter.koreanTitle} 표지 열리는 중`;
  flyCaseFromSpine(spineRect);
  revealTimer = setTimeout(() => {
    settleCase();
    stage.dataset.view = "cover";
    $("reveal-activate").focus();
    status.textContent = `${chapter.koreanTitle} 표지가 열렸습니다. 다시 누르면 상세 내용이 펼쳐집니다`;
    history.replaceState(null, "", `#${chapter.id}`);
  }, reducedMotion ? 20 : 690);
}

function closeDetail() {
  if (revealTimer) clearTimeout(revealTimer);
  settleCase();
  stopVideo();
  $("detail-video").innerHTML = "";
  stage.dataset.view = "stack";
  $("reveal-scene").setAttribute("aria-hidden", "true");
  $("detail-scene").setAttribute("aria-hidden", "true");
  history.replaceState(null, "", location.pathname + location.search);
  startCycle();
  status.textContent = "챕터 목록으로 돌아왔습니다";
}

function renderGallery(chapter) {
  return `<h3>이미지 갤러리</h3><div class="reader-cover-grid"><img src="${esc(chapter.cover)}" alt="${esc(chapter.koreanTitle)} 공식 이미지"><div class="reader-empty">이미지 추가</div><div class="reader-empty">이미지 추가</div></div><div class="reader-meta"><span>${esc(chapter.imageNote)}</span><a href="${esc(chapter.sourceUrl)}" target="_blank" rel="noopener noreferrer">이미지 출처 ↗</a></div>`;
}

function renderReader() {
  const panel = $("reader-scroll");
  panel.classList.toggle("is-chapter", readerTarget !== "series");
  if (readerTarget === "series") {
    $("reader-eyebrow").textContent = "SERIES OVERVIEW / 08 CHAPTERS";
    panel.innerHTML = `<div class="reader-title"><div><h2>${esc(archive.seriesIntro.title)}</h2><p>響け！ユーフォニアム · 팬 아카이브</p></div></div><div class="reader-body"><h3>작품 소개</h3><p>${displayText(archive.seriesIntro.summary)}</p><h3>주요 인물</h3><div class="reader-card-grid">${archive.seriesIntro.characters.map(person => `<article class="reader-card"><strong>${esc(person.name)}</strong><small>${esc(person.instrument)}</small><p>${displayText(person.note)}</p></article>`).join("")}</div><h3 style="margin-top:28px">챕터 목록</h3><div class="reader-chapter-list">${chapters.map((chapter, i) => `<button type="button" data-open="${i}"><img src="${esc(chapter.cover)}" alt=""><span>${esc(chapter.koreanTitle)}<small>${pad(i + 1)} · ${esc(chapter.kind)}</small></span></button>`).join("")}</div><div class="reader-meta"><span>비공식 팬 제작 쇼케이스</span><a href="https://anime-eupho.com/onair-series/" target="_blank" rel="noopener noreferrer">공식 시리즈 목록 ↗</a></div></div>`;
    return;
  }
  const chapter = chapters[selected];
  $("reader-eyebrow").textContent = `IMAGE GALLERY / CHAPTER ${pad(selected + 1)}`;
  panel.innerHTML = `<div class="reader-grid"><div class="reader-column"><div class="reader-title"><span class="reader-overline">COVER & VISUALS / ${pad(selected + 1)}</span><img src="${esc(chapter.logo)}" alt="${esc(chapter.japaneseTitle)} 공식 로고"><h2>${esc(chapter.koreanTitle)}</h2><p>${esc(chapter.japaneseTitle)}${chapter.part ? ` · ${esc(chapter.part)}` : ""}</p></div><div class="reader-body" role="region" aria-label="이미지 갤러리">${renderGallery(chapter)}</div></div><div class="reader-feature"><div class="reader-feature-top"><span>OFFICIAL VIDEO</span><span>${pad(selected + 1)} / ${pad(chapters.length)}</span></div><div class="reader-video">${videoFrame(chapter)}</div><div class="reader-feature-bar"><strong>${esc(chapter.koreanTitle)}</strong><a class="reader-video-link" href="https://www.youtube.com/watch?v=${esc(chapter.videoId)}" target="_blank" rel="noopener noreferrer">영상 원본 보기 ↗</a></div><div class="reader-feature-foot">${esc(chapter.videoLabel)} · 음소거 자동재생</div></div></div>`;
}

function openReader(target = "gallery") {
  readerFrom = ["detail", "cover"].includes(stage.dataset.view) ? stage.dataset.view : "stack";
  readerTarget = target;
  stopCycle();
  stopVideo();
  $("detail-video").innerHTML = "";
  renderReader();
  stage.dataset.view = "reader";
  $("reader-scene").setAttribute("aria-hidden", "false");
  if (target === "gallery") requestAnimationFrame(() => startVideo("reader-scroll"));
  $("reader-scroll").scrollTop = 0;
  $("reader-close").focus();
  status.textContent = target === "series" ? "시리즈 소개가 열렸습니다" : `${chapters[selected].koreanTitle} 이미지 갤러리가 열렸습니다`;
}

function closeReader() {
  stopVideo();
  stage.dataset.view = readerFrom;
  $("reader-scene").setAttribute("aria-hidden", "true");
  $("reader-scroll").innerHTML = "";
  if (readerFrom === "detail") {
    $("detail-video").innerHTML = videoFrame(chapters[selected]);
    requestAnimationFrame(() => startVideo("detail-video"));
    $("detail-close").focus();
  }
  else if (readerFrom === "cover") $("reveal-activate").focus();
  else startCycle();
  status.textContent = "상세 내용을 닫았습니다";
}

function navigate(delta) {
  if (stage.dataset.view !== "stack") return;
  setActive(active + delta);
  startCycle();
}

createStars();
createSpines();
createChapterTabs();
$("time-ticks").innerHTML = chapters.map(() => "<i></i>").join("");
$("time-range").addEventListener("input", event => {
  if (stage.dataset.view !== "stack") return;
  stopCycle();
  setActive(Number(event.target.value));
});
$("time-range").addEventListener("keydown", event => event.stopPropagation());
setActive(0);
stack.addEventListener("click", event => {
  const disc = event.target.closest(".disc");
  if (disc) openChapter(Number(disc.dataset.index));
});
$("previous-button").addEventListener("click", () => navigate(-1));
$("next-button").addEventListener("click", () => navigate(1));
$("reveal-activate").addEventListener("click", openCoverDetail);
$("about-button").addEventListener("click", () => openReader("series"));
$("rail-overview").addEventListener("click", () => openReader("series"));
$("chapter-tabs").addEventListener("click", event => {
  const tab = event.target.closest(".chapter-tab");
  if (!tab || stage.dataset.view === "opening") return;
  const index = Number(tab.dataset.index);
  if (index === selected && stage.dataset.view === "cover") openCoverDetail();
  else if (index === selected && stage.dataset.view === "detail") closeDetail();
  else openChapter(index);
});
$("detail-close").addEventListener("click", closeDetail);
$("gallery-button").addEventListener("click", () => openReader("gallery"));
$("reader-close").addEventListener("click", closeReader);
$("reader-scroll").addEventListener("click", event => {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    readerTab = tab.dataset.tab;
    $("reader-scroll").querySelectorAll("[data-tab]").forEach(button => button.setAttribute("aria-selected", String(button === tab)));
    $("reader-body").innerHTML = renderChapterTab(chapters[selected], readerTab);
    return;
  }
  const chapterButton = event.target.closest("[data-open]");
  if (chapterButton) {
    stage.dataset.view = "stack";
    $("reader-scene").setAttribute("aria-hidden", "true");
    openChapter(Number(chapterButton.dataset.open));
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    if (stage.dataset.view === "reader") closeReader();
    else if (stage.dataset.view === "detail" || stage.dataset.view === "cover" || stage.dataset.view === "opening") closeDetail();
    return;
  }
  if (stage.dataset.view === "stack") {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); navigate(1); }
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); navigate(-1); }
    if (event.key === "Enter" && document.activeElement === document.body) openChapter(active);
  }
});
stage.addEventListener("wheel", event => {
  if (stage.dataset.view !== "stack") return;
  event.preventDefault();
  const now = Date.now();
  if (now - lastWheel < 430) return;
  lastWheel = now;
  navigate(event.deltaY >= 0 ? 1 : -1);
}, { passive: false });
stage.addEventListener("mouseenter", stopCycle);
stage.addEventListener("mouseleave", startCycle);
stage.addEventListener("focusin", stopCycle);
stage.addEventListener("focusout", () => setTimeout(startCycle, 0));
$("chapter-tabs").addEventListener("mouseenter", stopCycle);
$("chapter-tabs").addEventListener("mouseleave", startCycle);
document.addEventListener("visibilitychange", startCycle);
const requestedId = new URLSearchParams(location.search).get("open");
const requestedIndex = chapters.findIndex(chapter => chapter.id === requestedId);
const rawHash = location.hash.slice(1);
const openFromHash = rawHash.startsWith("open-");
const startId = openFromHash ? rawHash.slice(5) : rawHash;
const startIndex = chapters.findIndex(chapter => chapter.id === startId);
if (requestedIndex >= 0) openChapter(requestedIndex, true);
else if (openFromHash && startIndex >= 0) openChapter(startIndex, true);
else {
  // 처음 들어오면 항상 블루레이 책등 화면부터
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  startCycle();
}
