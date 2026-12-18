import { escapeHtml } from "./layout.js";

function formatInline(segment: string): string {
  const links: string[] = [];
  let text = segment.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_match, label: string, url: string) => {
      const idx = links.length;
      links.push(
        `<a class="md-link" href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`,
      );
      return `@@MDLINK_${idx}@@`;
    },
  );

  text = text.replace(/(https?:\/\/[^\s<]+)/g, (url: string) => {
    const clean = url.replace(/[.,;:!?)]+$/, "");
    const trail = url.slice(clean.length);
    return `<a class="md-link" href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${trail}`;
  });

  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/@@MDLINK_(\d+)@@/g, (_match, i: string) => links[Number(i)] ?? "");
  return text;
}

export function renderMarkdown(raw: string): string {
  if (!raw) return "";

  let text = escapeHtml(raw).replace(/\r\n?/g, "\n");

  const codeBlocks: string[] = [];
  text = text.replace(
    /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g,
    (_match, lang: string, code: string) => {
      const idx = codeBlocks.length;
      const langTag = lang ? `<span class="md-lang">${lang}</span>` : "";
      codeBlocks.push(
        `<pre class="md-pre">${langTag}<code>${code.replace(/\n$/, "")}</code></pre>`,
      );
      return `\n@@CODEBLOCK_${idx}@@\n`;
    },
  );

  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="md-code">${code}</code>`);
    return `@@INLINECODE_${idx}@@`;
  });

  const lines = text.split("\n");
  const out: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const closeList = (): void => {
    if (listType !== null) {
      out.push(listType === "ul" ? "</ul>" : "</ol>");
      listType = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    const cbMatch = /^@@CODEBLOCK_(\d+)@@$/.exec(trimmed);
    if (cbMatch) {
      closeList();
      out.push(codeBlocks[Number(cbMatch[1])] ?? "");
      continue;
    }

    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      closeList();
      const level = (hMatch[1] ?? "#").length;
      const headingText = hMatch[2] ?? "";
      const tagLevel = level + 2;
      out.push(
        `<h${tagLevel} class="md-h md-h${level}">${formatInline(headingText)}</h${tagLevel}>`,
      );
      continue;
    }

    const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (ulMatch) {
      if (listType !== "ul") {
        closeList();
        out.push('<ul class="md-list">');
        listType = "ul";
      }
      out.push(`<li>${formatInline(ulMatch[1] ?? "")}</li>`);
      continue;
    }

    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (olMatch) {
      if (listType !== "ol") {
        closeList();
        out.push('<ol class="md-list">');
        listType = "ol";
      }
      out.push(`<li>${formatInline(olMatch[1] ?? "")}</li>`);
      continue;
    }

    closeList();
    out.push(`<p class="md-p">${formatInline(trimmed)}</p>`);
  }
  closeList();

  let html = out.join("");
  html = html.replace(/@@INLINECODE_(\d+)@@/g, (_match, i: string) => inlineCodes[Number(i)] ?? "");
  html = html.replace(/@@CODEBLOCK_(\d+)@@/g, (_match, i: string) => codeBlocks[Number(i)] ?? "");
  return html;
}

export function plainSummary(raw: string): string {
  return String(raw || "")
    .replace(/```[\s\S]*?```/g, " [code] ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[#>*\-\d.]+\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
