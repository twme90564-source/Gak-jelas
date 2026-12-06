"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { fetchApi } = require("@libs/fetch");
const { load } = require("cheerio");

const BASE_URL = "https://sakuranovel.id";

async function popularNovels(page) {
  const url = BASE_URL + "/page/" + page + "/";
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  const novels = [];

  $("article").each((i, el) => {
    const a = $(el).find("a").first();
    const title = $(el).find("h2, h3").first().text().trim();
    const cover =
      $(el).find("img").first().attr("src") ||
      $(el).find("img").first().attr("data-src") ||
      "";
    const path = a.attr("href") || "";

    if (title && path) {
      novels.push({ name: title, path: path, cover: cover });
    }
  });

  return novels;
}

async function searchNovels(searchTerm, page) {
  const url = BASE_URL + "/?s=" + encodeURIComponent(searchTerm);
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  const novels = [];

  $("article").each((i, el) => {
    const a = $(el).find("a").first();
    const title = $(el).find("h2, h3").first().text().trim();
    const cover =
      $(el).find("img").first().attr("src") ||
      $(el).find("img").first().attr("data-src") ||
      "";
    const path = a.attr("href") || "";

    if (title && path) {
      novels.push({ name: title, path: path, cover: cover });
    }
  });

  return novels;
}

async function parseNovel(novelPath) {
  const url = novelPath.startsWith("http") ? novelPath : BASE_URL + novelPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);

  const novel = {
    path: novelPath,
    name: $("h1").first().text().trim(),
    cover: $('meta[property="og:image"]').attr("content") || "",
    summary:
      $(".entry-content p").first().text().trim() ||
      $("p").first().text().trim(),
    author: "SakuraNovel",
    genres: [],
    status: "Ongoing",
    chapters: []
  };

  $("a").each((i, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().trim();
    if (
      href.includes("/chapter/") ||
      href.includes("-chapter-") ||
      href.includes("/bab-")
    ) {
      novel.chapters.push({ name: title, path: href });
    }
  });

  return novel;
}

async function parseChapter(chapterPath) {
  const url = chapterPath.startsWith("http")
    ? chapterPath
    : BASE_URL + chapterPath;
  const result = await fetchApi(url);
  const body = await result.text();
  const $ = load(body);
  const content = $(".entry-content").html() || $("article").html() || "";
  return content;
}

const plugin = {
  id: "sakuranovel",
  name: "SakuraNovel",
  site: BASE_URL,
  version: "1.0.0",
  icon: "https://sakuranovel.id/favicon.ico",
  filters: {},
  popularNovels,
  searchNovels,
  parseNovel,
  parseChapter
};

exports.default = plugin;
