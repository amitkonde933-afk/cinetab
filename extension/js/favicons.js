// Auto-generated local favicon bundle for instant, offline icons (zero network requests).
// Maps normalized hostnames (lowercase, without leading 'www.') to bundled PNG assets.
export const BUNDLED_FAVICONS = {
  "aistudio.google.com": "assets/favicons/aistudio-google-com.png",
  "amazon.com": "assets/favicons/amazon-com.png",
  "app.slack.com": "assets/favicons/app-slack-com.png",
  "apple.com": "assets/favicons/apple-com.png",
  "arstechnica.com": "assets/favicons/arstechnica-com.png",
  "bandcamp.com": "assets/favicons/bandcamp-com.png",
  "bhphotovideo.com": "assets/favicons/bhphotovideo-com.png",
  "calendar.google.com": "assets/favicons/calendar-google-com.png",
  "caniuse.com": "assets/favicons/caniuse-com.png",
  "codepen.io": "assets/favicons/codepen-io.png",
  "coursera.org": "assets/favicons/coursera-org.png",
  "dash.cloudflare.com": "assets/favicons/dash-cloudflare-com.png",
  "developer.chrome.com": "assets/favicons/developer-chrome-com.png",
  "developer.mozilla.org": "assets/favicons/developer-mozilla-org.png",
  "disneyplus.com": "assets/favicons/disneyplus-com.png",
  "docs.google.com": "assets/favicons/docs-google-com.png",
  "dribbble.com": "assets/favicons/dribbble-com.png",
  "drive.google.com": "assets/favicons/drive-google-com.png",
  "exercism.org": "assets/favicons/exercism-org.png",
  "figma.com": "assets/favicons/figma-com.png",
  "gemini.google.com": "assets/favicons/gemini-google-com.png",
  "github.com": "assets/favicons/github-com.png",
  "gog.com": "assets/favicons/gog-com.png",
  "hotstar.com": "assets/favicons/hotstar-com.png",
  "huggingface.co": "assets/favicons/huggingface-co.png",
  "hulu.com": "assets/favicons/hulu-com.png",
  "ign.com": "assets/favicons/ign-com.png",
  "imdb.com": "assets/favicons/imdb-com.png",
  "jiohotstar.com": "assets/favicons/hotstar-com.png",
  "khanacademy.org": "assets/favicons/khanacademy-org.png",
  "leetcode.com": "assets/favicons/leetcode-com.png",
  "letterboxd.com": "assets/favicons/letterboxd-com.png",
  "linear.app": "assets/favicons/linear-app.png",
  "longreads.com": "assets/favicons/longreads-com.png",
  "mail.google.com": "assets/favicons/mail-google-com.png",
  "max.com": "assets/favicons/max-com.png",
  "medium.com": "assets/favicons/medium-com.png",
  "mubi.com": "assets/favicons/mubi-com.png",
  "nature.com": "assets/favicons/nature-com.png",
  "netflix.com": "assets/favicons/netflix-com.png",
  "news.ycombinator.com": "assets/favicons/news-ycombinator-com.png",
  "nintendo.com": "assets/favicons/nintendo-com.png",
  "notion.so": "assets/favicons/notion-so.png",
  "ocw.mit.edu": "assets/favicons/ocw-mit-edu.png",
  "open.spotify.com": "assets/favicons/open-spotify-com.png",
  "primevideo.com": "assets/favicons/primevideo-com.png",
  "quantamagazine.org": "assets/favicons/quantamagazine-org.png",
  "soundcloud.com": "assets/favicons/soundcloud-com.png",
  "store.epicgames.com": "assets/favicons/store-epicgames-com.png",
  "store.playstation.com": "assets/favicons/store-playstation-com.png",
  "store.steampowered.com": "assets/favicons/store-steampowered-com.png",
  "substack.com": "assets/favicons/substack-com.png",
  "techcrunch.com": "assets/favicons/techcrunch-com.png",
  "technologyreview.com": "assets/favicons/technologyreview-com.png",
  "theverge.com": "assets/favicons/theverge-com.png",
  "tv.apple.com": "assets/favicons/tv-apple-com.png",
  "twitch.tv": "assets/favicons/twitch-tv.png",
  "unsplash.com": "assets/favicons/unsplash-com.png",
  "vercel.com": "assets/favicons/vercel-com.png",
  "wired.com": "assets/favicons/wired-com.png",
  "xbox.com": "assets/favicons/xbox-com.png",
  "youtube.com": "assets/favicons/youtube-com.png"
};

export function getBundledFavicon(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    if (BUNDLED_FAVICONS[host]) return BUNDLED_FAVICONS[host];
    // Check parent domain fallback (e.g. docs.github.com -> github.com)
    const parts = host.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      const parent = parts.slice(i).join('.');
      if (BUNDLED_FAVICONS[parent]) return BUNDLED_FAVICONS[parent];
    }
  } catch {
    // ignore invalid URLs
  }
  return '';
}
