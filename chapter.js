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
    return escapeHtml(value).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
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

  function showSections(sections) {
    for (const [name, id] of Object.entries(sectionIds)) $(id).innerHTML = renderMarkdown(sections[name]);
  }

  const text = (window.CHAPTER_CONTENT || {})[chapter.id] || "";
  showSections(splitSections(text));
  if (location.hash.slice(1) !== chapter.id) history.replaceState(null, "", `chapter.html#${chapter.id}`);
}
