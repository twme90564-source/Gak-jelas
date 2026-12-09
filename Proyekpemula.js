"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { fetchApi } = require("@libs/fetch");
const { load } = require("cheerio");
const BASE_URL = "https://sakuranovel.id";

function fixUrl(url) {
  if (!url) return "";
  url = url.trim();
  if (url.startsWith("data:image") || url.includes("placeholder") || url.includes("blank.")) return "";
  if (url.startsWith("//")) url = "https:" + url;
  else if (url.startsWith("/")) url = BASE_URL + url;
  if (url.startsWith("http://")) url = url.replace("http://", "https://");
  return url;
}

function decodeBase64Utf8(str) {
  if (!str) return "";
  const clean = str.replace(/[^A-Za-z0-9+/=]/g, "");
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = chars.indexOf(clean[i + 2]);
    const c4 = chars.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) break;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (clean[i + 2] !== "=" && c3 >= 0) {
      bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    }
    if (clean[i + 3] !== "=" && c4 >= 0) {
      bytes.push(((c3 & 3) << 6) | c4);
    }
  }
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b1 = bytes[i++];
    if (b1 < 0x80) {
      out += String.fromCharCode(b1);
    } else if (b1 >= 0xc0 && b1 < 0xe0 && i < bytes.length) {
      const b2 = bytes[i++];
      out += String.fromCharCode(((b1 & 0x1f) << 6) | (b2 & 0x3f));
    } else if (b1 >= 0xe0 && b1 < 0xf0 && i + 1 < bytes.length) {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      out += String.fromCharCode(((b1 & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f));
    } else if (b1 >= 0xf0 && i + 2 < bytes.length) {
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const b4 = bytes[i++];
      const cp = ((b1 & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f);
      const offset = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff));
    }
  }
  return out;
}

function parseList(body) {
  const $ = load(body);
  $("header, nav, footer, aside, .sidebar").remove();
  const novels = [];
  const seen = new Set();

  const items = $(".flexbox3-item, .flexbox2-item, .flexbox4-item, .flexbox-item, .bsx, article");
  items.each((i, el) => {
    const titleLink = $(el).find(".title a, .flexbox-title, h2 a, h3 a").first();
    const fallbackLink = $(el).find("a").first();
    const title = (titleLink.text() || fallbackLink.attr("title") || fallbackLink.text()).replace(/\s+/g, " ").trim();
    const path = titleLink.attr("href") || fallbackLink.attr("href") || "";

    const img = $(el).find("img").first();
    const cover = fixUrl(
      img.attr("data-lazy-src") ||
      img.attr("data-src") ||
      img.attr("src") ||
      ""
    );

    if (title && path && path.includes("/series/") && !seen.has(path)) {
      seen.add(path);
      novels.push({ name: title, path: path, cover: cover });
    }
  });

  return novels;
}

async function popularNovels(page) {
  const url = page === 1 ? BASE_URL + "/" : BASE_URL + "/page/" + page + "/";
  const result = await fetchApi(url);
  const body = await result.text();
  return parseList(body);
}

async function searchNovels(searchTerm, page) {
  const url = BASE_URL + "/?s=" + encodeURIComponent(searchTerm);
  const result = await fetchApi(url);
  const body = await result.text();
  return parseList(body);
}

async function parseNovel(novelPath) {
  const url = novelPath.startsWith("http") ? novelPath : BASE_URL + novelPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);

  const ogCover = fixUrl($('meta[property="og:image"]').attr("content"));
  const thumbCover = fixUrl($(".series-thumb img, .flexbox3-thumb img, .thumb img").first().attr("src"));

  const novel = {
    path: novelPath,
    name: $("h1").first().text().trim(),
    cover: ogCover || thumbCover || "",
    summary: $(".series-synops p, .entry-content p").first().text().trim() || $("p").first().text().trim(),
    author: "SakuraNovel",
    genres: [],
    status: "Ongoing",
    chapters: []
  };

  $("header, nav, footer, aside, .sidebar, .widget, .related, .recommended").remove();

  const container = $(".series-chapterlist, .eplister, .clstyle, #chapterlist, .list-chapter");
  const linkElements = container.length > 0 ? container.find("a") : $("a");

  linkElements.each((i, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().replace(/\s+/g, " ").trim();
    const lower = (href + " " + title).toLowerCase();
    if (
      (lower.includes("chapter") || lower.includes("/bab-") || lower.includes("prolog") || lower.includes("illustration")) &&
      !href.includes("/series/")
    ) {
      if (title && title.length > 1 && title.length < 200) {
        novel.chapters.push({ name: title, path: href });
      }
    }
  });

  novel.chapters = novel.chapters.filter((v, i, a) => a.findIndex(t => t.path === v.path) === i);
  novel.chapters.reverse();

  const hasVol = novel.chapters.some(c => /vol(?:ume)?[\s\.\-]*\d+/i.test(c.name + " " + c.path));

  novel.chapters.sort((a, b) => {
    const getNum = (str, regex, fallback) => {
      const m = str.match(regex);
      return m ? parseFloat(m[1]) : fallback;
    };
    const volFallback = hasVol ? 9999 : 0;
    const volA = getNum(a.name + " " + a.path, /vol(?:ume)?[\s\.\-]*(\d+)/i, volFallback);
    const volB = getNum(b.name + " " + b.path, /vol(?:ume)?[\s\.\-]*(\d+)/i, volFallback);
    if (volA !== volB) return volA - volB;

    const isPrologA = /prolog|illustration/i.test(a.name + " " + a.path);
    const isPrologB = /prolog|illustration/i.test(b.name + " " + b.path);
    const chA = isPrologA ? 0 : getNum(a.name + " " + a.path, /(?:chapter|ch|bab)[\s\.\-]*(\d+(?:\.\d+)?)/i, 0);
    const chB = isPrologB ? 0 : getNum(b.name + " " + b.path, /(?:chapter|ch|bab)[\s\.\-]*(\d+(?:\.\d+)?)/i, 0);
    return chA - chB;
  });

  return novel;
}

async function parseChapter(chapterPath) {
  let url = chapterPath;
  if (!url.startsWith("http")) {
    url = BASE_URL + (url.startsWith("/") ? "" : "/") + url;
  }

  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);

  // 1. Ambil dan dekode teks Base64 di atribut data-content (#chapter-content)
  const encoded = $("#chapter-content").attr("data-content") || $("[data-content]").first().attr("data-content");
  if (encoded) {
    const decoded = decodeBase64Utf8(encoded);
    if (decoded && decoded.trim().length > 50) {
      const $c = load(decoded);
      $c("script, style, iframe, .ads, .adsbygoogle").remove();
      $c("[style]").removeAttr("style");
      return $c.html() || decoded;
    }
  }

  // 2. Cadangan untuk chapter lama yang tidak memakai enkripsi data-content
  $(
    "script, style, nav, header, footer, aside, .sidebar, .ads, iframe, " +
    ".settingz, .showsetting, .sidenav, .navi-chapter, .entry-paginations, " +
    ".nav-chapter, .share-entry, #comments, .comments-area, #commentform"
  ).remove();

  const selectors = ["#chapter-content", ".asasasasasasasas", ".post-body", ".single-post", ".entry-content"];
  for (const sel of selectors) {
    const el = $(sel).first();
    if (el.length > 0 && el.text().trim().length > 100) {
      el.find("[style]").removeAttr("style");
      return el.html() || "";
    }
  }

  return "<p>Isi chapter gagal dimuat.</p>";
}

const plugin = {
  id: "sakuranovel",
  name: "SakuraNovel",
  site: BASE_URL,
  version: "1.1.2",
  icon: "https://sakuranovel.id/favicon.ico",
  filters: {},
  popularNovels,
  searchNovels,
  parseNovel,
  parseChapter
};

exports.default = plugin;
