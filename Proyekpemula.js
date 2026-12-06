const { fetchApi } = require('@libs/fetch');
const { load } = require('cheerio');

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
    const cover = $(el).find("img").first().attr("src") || $(el).find("img").first().attr("data-src") || "";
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
    const cover = $(el).find("img").first().attr("src") || $(el).find("img").first().attr("data-src") || "";
    const path = a.attr("href") || "";
    if (title && path) {
      novels.push({ name: title, path: path, cover: cover });
    }
  });
  return novels;
}

async function parseNovel(novelUrl) {
  const result = await fetchApi(novelUrl);
  const body = await result.text();
  const $ = load(body);
  const novel = {
    name: $("h1").first().text().trim(),
    cover: $('meta[property="og:image"]').attr("content") || "",
    summary: $(".entry-content p").first().text().trim() || $("p").first().text().trim(),
    author: "SakuraNovel",
    genres: [],
    status: "Ongoing",
    chapters: []
  };
  $("a").each((i, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().trim();
    if (href.includes("/chapter/") || href.includes("-chapter-") || href.includes("/bab-")) {
      novel.chapters.push({ name: title, path: href });
    }
  });
  return novel;
}

async function parseChapter(chapterUrl) {
  const result = await fetchApi(chapterUrl);
  const body = await result.text();
  const $ = load(body);
  const content = $(".entry-content").html() || $("article").html() || "";
  return content;
}
