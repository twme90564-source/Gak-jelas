"use strict";
const { fetchApi } = require("@libs/fetch");
const { load } = require("cheerio");
const BASE_URL = "https://sakuranovel.id";

function parseList(body) {
  const $ = load(body);
  const novels = [];
  const seen = new Set();
  // Coba semua selector yang dipake tema WP novel Indo
  const items = $(".bsx, .listupd .bs, article, .post, .utao, .list-item, .manga-card, .novel-item");
  items.each((i, el) => {
    const a = $(el).find("a").first();
    const title = $(el).find("h2, h3, .title, .tt, a").first().text().trim();
    const cover = $(el).find("img").first().attr("src") || $(el).find("img").first().attr("data-src") || $(el).find("img").first().attr("data-lazy-src") || "";
    const path = a.attr("href") || "";
    if (title && path && !seen.has(path)) { seen.add(path); novels.push({ name: title, path: path, cover: cover }); }
  });
  // Fallback: kalo masih 0, sapu semua link novel
  if (novels.length === 0) {
    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      const title = $(el).text().trim();
      const img = $(el).find("img").attr("src") || "";
      if (href.includes("sakuranovel.id") && title.length > 2 && title.length < 120 && !href.includes("/page/") && !href.includes("?s=") && !href.includes("/category/") && !href.includes("/tag/")) {
        if (!seen.has(href)) { seen.add(href); novels.push({ name: title, path: href, cover: img }); }
      }
    });
  }
  return novels;
}

async function popularNovels(page) {
  const url = BASE_URL + "/page/" + page + "/";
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
  const novel = { path: novelPath, name: $("h1").first().text().trim(), cover: $('meta[property="og:image"]').attr("content") || "", summary: $(".entry-content p").first().text().trim() || $("p").first().text().trim(), author: "SakuraNovel", genres: [], status: "Ongoing", chapters: [] };
  $("a").each((i, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().trim();
    if (href.includes("/chapter/") || href.includes("-chapter-") || href.includes("/bab-") || href.includes("/novel/") || href.includes("chapter")) {
      if (title && title.length > 1 && title.length < 200) novel.chapters.push({ name: title, path: href });
    }
  });
  novel.chapters = novel.chapters.filter((v,i,a)=>a.findIndex(t=>t.path===v.path)===i);
  return novel;
}
async function parseChapter(chapterPath) {
  const url = chapterPath.startsWith("http") ? chapterPath : BASE_URL + chapterPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  return $(".entry-content").html() || $("article").html() || "";
}
const plugin = { id: "sakuranovel", name: "SakuraNovel", site: BASE_URL, version: "1.0.2", icon: "https://sakuranovel.id/favicon.ico", filters: {}, popularNovels, searchNovels, parseNovel, parseChapter };
exports.default = plugin;
