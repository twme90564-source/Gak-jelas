"use strict";
const { fetchApi } = require("@libs/fetch");
const { load } = require("cheerio");
const BASE_URL = "https://sakuranovel.id";

const BLACKLIST = ["novel","light novel","web novel","tamat","genre","tags","bookmark","cari","request","home","beranda","login","register","daftar","search","kategori","all novel","ongoing","completed"];
function cleanTitle(t){ return t.replace(/^\d+[\.\s]*/, "").trim(); }

function parseList(body) {
  const $ = load(body);
  $("header, nav, footer, .navbar, .menu, .topbar").remove();
  const novels = [];
  const seen = new Set();
  const items = $(".bsx, .listupd .bs, article, .post, .utao, .list-item, .manga-card, .novel-item");
  items.each((i, el) => {
    const a = $(el).find("a").first();
    let title = cleanTitle($(el).find("h2, h3, .title, .tt, a").first().text().trim());
    const cover = $(el).find("img").first().attr("src") || $(el).find("img").first().attr("data-src") || $(el).find("img").first().attr("data-lazy-src") || $(el).find("img").first().attr("data-original") || "";
    const path = a.attr("href") || "";
    if (!title || !path) return;
    if (BLACKLIST.includes(title.toLowerCase())) return;
    if (title.length < 3) return;
    if (!seen.has(path)) { seen.add(path); novels.push({ name: title, path: path, cover: cover }); }
  });
  if (novels.length === 0) {
    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      let title = cleanTitle($(el).text().trim());
      const img = $(el).find("img").attr("src") || $(el).find("img").attr("data-src") || "";
      if (BLACKLIST.includes(title.toLowerCase())) return;
      if (href.includes("sakuranovel.id") && title.length > 2 && title.length < 120 && !href.includes("/page/") && !href.includes("?s=") && !href.includes("/category/") && !href.includes("/tag/") && !href.includes("/genre/")) {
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

// INI YANG DIBENERIN - URUTAN CHAPTER
async function parseNovel(novelPath) {
  const url = novelPath.startsWith("http") ? novelPath : BASE_URL + novelPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  const novel = { path: novelPath, name: $("h1").first().text().trim(), cover: $('meta[property="og:image"]').attr("content") || "", summary: $(".entry-content p").first().text().trim() || $("p").first().text().trim(), author: "SakuraNovel", genres: [], status: "Ongoing", chapters: [] };
  $("a").each((i, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().trim();
    if (href.includes("/chapter/") || href.includes("-chapter-") || href.includes("/bab-") || href.includes("chapter")) {
      if (title && title.length > 1 && title.length < 200) novel.chapters.push({ name: title, path: href });
    }
  });
  // Hapus duplikat dulu
  novel.chapters = novel.chapters.filter((v,i,a)=>a.findIndex(t=>t.path===v.path)===i);
  // Balik urutan: dari yang paling baru -> jadi yang paling lama dulu (Ch 1 di atas)
  novel.chapters.reverse();
  // Urutin beneran pake angka Vol & Ch biar Vol 1 Ch 1 paling atas, Vol 2 Ch 10 paling bawah
  novel.chapters.sort((a,b) => {
    const getNum = (str, regex) => {
      const m = str.match(regex);
      return m ? parseFloat(m[1]) : 0;
    };
    const volA = getNum(a.name + " " + a.path, /vol(?:ume)?[\s\.\-]*(\d+)/i);
    const volB = getNum(b.name + " " + b.path, /vol(?:ume)?[\s\.\-]*(\d+)/i);
    if (volA !== volB) return volA - volB;
    const chA = getNum(a.name + " " + a.path, /(?:chapter|ch|bab)[\s\.\-]*(\d+(\.\d+)?)/i);
    const chB = getNum(b.name + " " + b.path, /(?:chapter|ch|bab)[\s\.\-]*(\d+(\.\d+)?)/i);
    return chA - chB;
  });
  return novel;
}
async function parseChapter(chapterPath) {
  const url = chapterPath.startsWith("http") ? chapterPath : BASE_URL + chapterPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  $("script, style, nav, header, footer, .ads, iframe, .share, .nav-links").remove();
  let content = "";
  const selectors = [".entry-content",".epcontent","#content .entry-content",".post-content",".chapter-content",".read-content",".text-content","#reader",".novel-content",".content","article .entry",".ep-content","#chapter-content"];
  for (const sel of selectors) {
    const html = $(sel).html();
    if (html && html.trim().length > 200) { content = html; break; }
  }
  if (!content) {
    let paras = "";
    $("p").each((i, el) => {
      const t = $(el).text().trim();
      if (t.length > 30) paras += "<p>" + $(el).html() + "</p>";
    });
    content = paras;
  }
  if (!content || content.length < 200) {
    content = $("article").html() || $("main").html() || "";
  }
  return content;
}
const plugin = { id: "sakuranovel", name: "SakuraNovel", site: BASE_URL, version: "1.0.6", icon: "https://sakuranovel.id/favicon.ico", filters: {}, popularNovels, searchNovels, parseNovel, parseChapter };
exports.default = plugin;
