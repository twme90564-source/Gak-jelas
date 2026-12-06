const BASE_URL = "https://sakuranovel.id";

async function searchNovels(searchTerm) {
  const res = await fetch(BASE_URL + "/?s=" + encodeURIComponent(searchTerm));
  const html = await res.text();
  const results = [];
  const regex = /<a href="(https:\/\/sakuranovel\.id\/novel\/[^"]+)"[^>]*>.*?<img[^>]*src="([^"]+)"[^>]*>.*?<h2[^>]*>([^<]+)<\/h2>/gs;
  let m;
  while ((m = regex.exec(html)) !== null) {
    results.push({ url: m[1], title: m[3].trim(), cover: m[2] });
  }
  return results;
}

async function getPopularNovels(page) {
  if (!page) page = 1;
  const res = await fetch(BASE_URL + "/page/" + page + "/");
  const html = await res.text();
  const results = [];
  const regex = /<a href="(https:\/\/sakuranovel\.id\/novel\/[^"]+)"[^>]*>.*?<img[^>]*src="([^"]+)"[^>]*>.*?<h2[^>]*>([^<]+)<\/h2>/gs;
  let m;
  while ((m = regex.exec(html)) !== null) {
    results.push({ url: m[1], title: m[3].trim(), cover: m[2] });
  }
  return results;
}

async function getNovelDetails(url) {
  const res = await fetch(url);
  const html = await res.text();
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  const coverMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const descMatch = html.match(/<div class="[^"]*synopsis[^"]*"[^>]*>([\s\S]*?)<\/div>/);
  return {
    title: titleMatch ? titleMatch[1].trim() : "Sakura Novel",
    cover: coverMatch ? coverMatch[1] : "",
    description: descMatch ? descMatch[1].replace(/<[^>]+>/g, "").trim() : "",
    chapters: []
  };
}

async function getChapters(url) {
  const res = await fetch(url);
  const html = await res.text();
  const results = [];
  const regex = /<a href="(https:\/\/sakuranovel\.id\/[^"]+)"[^>]*>([^<]+)<\/a>/g;
  let m;
  while ((m = regex.exec(html)) !== null) {
    if (m[1].includes("/chapter/") || m[1].includes("-chapter-")) {
      results.push({ url: m[1], title: m[2].trim() });
    }
  }
  return results;
}

async function getChapterContent(url) {
  const res = await fetch(url);
  const html = await res.text();
  const match = html.match(/<div class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/);
  if (!match) return "";
  return match[1].replace(/<[^>]+>/g, "\n").trim();
}
