const archive = window.SHOWCASE_DATA;
const chapters = archive?.chapters || [];
const chapterId = location.hash.slice(1) || new URLSearchParams(location.search).get("chapter");
const chapter = chapters.find(item => item.id === chapterId);

if (!chapter) {
  location.replace("index.html");
} else {
  const $ = id => document.getElementById(id);
  const articleName = chapter.articleName || chapter.koreanTitle;
  const chapterIndex = chapters.indexOf(chapter) + 1;
  const number = String(chapterIndex).padStart(2, "0");
  const total = String(chapters.length).padStart(2, "0");
  const sectionIds = { story: "story-copy", characters: "characters-copy", assigned: "assigned-copy", free: "free-copy" };

  document.title = `${chapter.koreanTitle}의 이야기와 감상 | 響け！ユーフォニアム`;
  $("header-number").textContent = `${number} / ${total}`;
  $("index-count").textContent = `${number} / ${total}`;
  $("chapter-cover").src = chapter.cover;
  $("chapter-cover").alt = `${chapter.koreanTitle} 공식 이미지`;
  $("chapter-logo").src = chapter.logo;
  $("chapter-logo").alt = `${chapter.japaneseTitle} 공식 로고`;
  $("chapter-meta").textContent = `${chapter.kind} / ${chapter.year} / CHAPTER ${number}`;
  $("chapter-title").textContent = chapter.koreanTitle;
  $("chapter-japanese").textContent = chapter.japaneseTitle + (chapter.part ? ` · ${chapter.part}` : "");
  $("story-title").textContent = `${articleName}의 이야기와 감상`;
  $("story-index-title").textContent = `${articleName}의 이야기와 감상`;
  $("back-link").href = `index.html#open-${encodeURIComponent(chapter.id)}`;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function inlineMarkdown(value) {
    return escapeHtml(value)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }

  const isDraft = line => /^\s*(\*\*)?\[.*\](\*\*)?\s*$/.test(line);

  function renderMarkdown(lines) {
    const output = [];
    let paragraph = [];
    let list = [];
    let listType = "";

    const flushParagraph = () => {
      if (!paragraph.length) return;
      output.push(`<p${paragraph.every(isDraft) ? ' class="draft"' : ""}>${paragraph.map(inlineMarkdown).join("<br>")}</p>`);
      paragraph = [];
    };
    const flushList = () => {
      if (!list.length) return;
      output.push(`<${listType}>${list.map(item => `<li>${inlineMarkdown(item)}</li>`).join("")}</${listType}>`);
      list = [];
      listType = "";
    };

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim()) {
        flushParagraph();
        flushList();
        continue;
      }
      const heading = /^\s*#{1,4}\s+(.+)$/.exec(line);
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
      const ordered = /^\s*\d+\.\s+(.+)$/.exec(line);
      if (heading) {
        flushParagraph();
        flushList();
        output.push(`<h3${isDraft(heading[1]) ? ' class="draft"' : ""}>${inlineMarkdown(heading[1])}</h3>`);
      } else if (bullet || ordered) {
        flushParagraph();
        const nextType = bullet ? "ul" : "ol";
        if (listType && listType !== nextType) flushList();
        listType = nextType;
        list.push((bullet || ordered)[1]);
      } else {
        flushList();
        paragraph.push(line);
      }
    }
    flushParagraph();
    flushList();
    return output.join("") || '<p class="empty-copy">내용을 준비 중입니다.</p>';
  }

  function splitSections(markdown) {
    const sections = { story: [], characters: [], assigned: [], free: [] };
    const headingToSection = {
      "이야기와 감상": "story",
      "등장인물": "characters",
      "과제곡": "assigned",
      "자유곡": "free"
    };
    let current = "story";
    for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
      const match = /^##\s+(.+?)\s*$/.exec(line);
      if (match && headingToSection[match[1]]) current = headingToSection[match[1]];
      else sections[current].push(line);
    }
    return sections;
  }

  // 등장인물: "### 이름" 하나가 카드 하나. 카드 안의 **굵은 줄** = 악기, ![이름](사진) = 사진, 나머지 = 소개
  function renderCast(lines) {
    const people = [];
    let person = null;
    for (const raw of lines) {
      const line = raw.trimEnd();
      const head = /^\s*#{3}\s+(.+)$/.exec(line);
      if (head) { person = { name: head[1], role: "", img: "", body: [] }; people.push(person); continue; }
      if (!person) continue;
      const img = /^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/.exec(line);
      const role = /^\s*\*\*(.+)\*\*\s*$/.exec(line);
      if (img) person.img = img[2];
      else if (role && !person.role) person.role = role[1];
      else person.body.push(line);
    }
    if (!people.length) return renderMarkdown(lines);
    return `<div class="cast-grid">${people.map(p => `<article class="cast-card">
      <div class="cast-photo">${p.img ? `<img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" loading="lazy">` : ""}</div>
      <div class="cast-text"><h3${isDraft(p.name) ? ' class="draft"' : ""}>${inlineMarkdown(p.name)}</h3>
      ${p.role ? `<p class="cast-role${isDraft(p.role) ? " draft" : ""}">${inlineMarkdown(p.role)}</p>` : ""}
      ${p.body.some(l => l.trim()) ? renderMarkdown(p.body) : ""}</div></article>`).join("")}</div>`;
  }

  const ICONS = {
    spotify: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1DB954"/><path d="M6.2 9.3c3.9-1.2 8.3-.8 11.6 1.2M6.9 12.4c3.2-.9 6.8-.6 9.6 1M7.5 15.3c2.6-.7 5.3-.5 7.6.8" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round"/></svg>',
    apple: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="am" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FA5A6F"/><stop offset="1" stop-color="#F8283F"/></linearGradient></defs><rect width="24" height="24" rx="6" fill="url(#am)"/><path d="M15.8 5.6 10 6.8v7.9a2.3 2.3 0 1 0 1.3 2V9.4l4.5-.9v4.9a2.3 2.3 0 1 0 1.3 2V5.3z" fill="#fff"/></svg>',
    ytm: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#FF0000"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M10.3 9.2v5.6l4.6-2.8z" fill="#fff"/></svg>'
  };

  function renderPiece(piece, noteLines) {
    const q = encodeURIComponent(piece.q || piece.title);
    const links = [
      ["spotify", "Spotify", `https://open.spotify.com/search/${q}`],
      ["apple", "Apple Music", `https://music.apple.com/search?term=${q}`],
      ["ytm", "YouTube Music", `https://music.youtube.com/search?q=${q}`]
    ].map(([key, name, url]) => `<a class="stream-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${name}에서 듣기" title="${name}">${ICONS[key]}</a>`).join("");
    const video = piece.yt ? `<button class="video-thumb" type="button" data-yt="${escapeHtml(piece.yt)}" aria-label="${escapeHtml(piece.title)} 영상 재생">
        <img src="https://i.ytimg.com/vi/${escapeHtml(piece.yt)}/hqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"><span class="video-play" aria-hidden="true">▶</span></button>
      <p class="video-caption">${escapeHtml(piece.ytLabel || "")} · <a href="https://www.youtube.com/watch?v=${escapeHtml(piece.yt)}" target="_blank" rel="noopener noreferrer">YouTube에서 보기 ↗</a></p>` : "";
    const note = noteLines && noteLines.some(l => l.trim()) ? `<div class="piece-note">${renderMarkdown(noteLines)}</div>` : "";
    return `<div class="piece-card">
      <div class="piece-head"><div><p class="piece-title">${escapeHtml(piece.title)}</p><p class="piece-sub">${escapeHtml(piece.sub || "")}</p><p class="piece-composer">${escapeHtml(piece.composer || "")}</p></div><div class="stream-links">${links}</div></div>
      ${video}${note}</div>`;
  }

  function showSections(sections) {
    const music = (window.MUSIC || {})[chapter.id] || {};
    for (const [name, id] of Object.entries(sectionIds)) {
      if (name === "assigned" || name === "free") {
        const piece = name === "assigned" ? music.set : music.free;
        const part = $(id).closest(".music-part");
        if (!piece) { part.hidden = true; continue; }
        $(id).innerHTML = renderPiece(piece, sections[name]);
        continue;
      }
      $(id).innerHTML = name === "characters" ? renderCast(sections[name]) : renderMarkdown(sections[name]);
    }
    if (!music.set && !music.free) {
      $("music-section").hidden = true;
      const tocLink = document.querySelector('a[href="#music-section"]');
      if (tocLink) tocLink.hidden = true;
    } else {
      $("music-title").textContent = music.set && music.free ? "과제곡과 자유곡" : (music.set ? "과제곡" : "자유곡");
      const tocText = document.querySelector('a[href="#music-section"] span:last-child');
      if (tocText) tocText.textContent = $("music-title").textContent;
    }
    document.querySelectorAll(".video-thumb").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.yt;
      btn.outerHTML = `<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="YouTube 영상" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    }));
  }

  function _unusedShowSections(sections) {
    for (const [name, id] of Object.entries(sectionIds)) $(id).innerHTML = name === "characters" ? renderCast(sections[name]) : renderMarkdown(sections[name]);
  }

  const text = (window.CHAPTER_CONTENT || {})[chapter.id] || "";
  showSections(splitSections(text));
  if (location.hash.slice(1) !== chapter.id) history.replaceState(null, "", `chapter.html#${chapter.id}`);
}
