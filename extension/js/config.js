export const APP_BRAND = 'CineTab';

export const WALLPAPER_COLLECTIONS = [
  'All',
  'Heritage & Culture',
  'Samurai & Ink',
  'Machines',
  'Wildlife & Nature',
  'Dark Fantasy'
];

export const BUILTIN_WALLPAPERS = [
  // Heritage & Culture (Default collection)
  {
    id: 'builtin-shivaji-maharaj',
    name: 'Shivaji Maharaj',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/shivaji-maharaj.jpg',
    fallbackAccent: '#c46a24',
    position: 'center 22%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-jijau-shivaji',
    name: 'Rajmata Jijau & Shivaji',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/jijau-shivaji.jpg',
    fallbackAccent: '#b83b2c',
    position: 'center 22%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-nandi-shivalinga',
    name: 'Nandi & Shivalinga',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/nandi-shivalinga.jpg',
    fallbackAccent: '#c9822e',
    position: 'center 42%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-krishna-peek',
    name: 'Krishna Peeking',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/krishna-peek.jpg',
    fallbackAccent: '#4668a8',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-krishna-curtain',
    name: 'Krishna Reveal',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/krishna-curtain.jpg',
    fallbackAccent: '#2e6fd4',
    position: 'center 25%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-sacred-ritual',
    name: 'Fire Ritual',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/sacred-ritual.jpg',
    fallbackAccent: '#c9521e',
    position: 'center 20%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-mosaic-buddha',
    name: 'Mosaic Buddha',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/mosaic-buddha.jpg',
    fallbackAccent: '#d97724',
    position: 'center 28%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-stained-lantern',
    name: 'Stained Lantern',
    collection: 'Heritage & Culture',
    src: 'assets/wallpapers/stained-lantern.jpg',
    fallbackAccent: '#b85c2b',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },

  // Samurai & Ink
  {
    id: 'builtin-rising-sun-samurai',
    name: 'Rising Sun Samurai',
    collection: 'Samurai & Ink',
    src: 'assets/wallpapers/rising-sun-samurai.jpg',
    fallbackAccent: '#c92121',
    position: 'center center',
    fit: 'cover',
    tone: 'light',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-pagoda-bridge',
    name: 'Pagoda & Bridge',
    collection: 'Samurai & Ink',
    src: 'assets/wallpapers/pagoda-bridge.jpg',
    fallbackAccent: '#c43123',
    position: 'center center',
    fit: 'cover',
    tone: 'light',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-ink-koi',
    name: 'Ink Koi Duo',
    collection: 'Samurai & Ink',
    src: 'assets/wallpapers/ink-koi.jpg',
    fallbackAccent: '#b82820',
    position: 'center center',
    fit: 'cover',
    tone: 'light',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-crimson-ronin',
    name: 'Crimson Ronin',
    collection: 'Samurai & Ink',
    src: 'assets/wallpapers/crimson-ronin.jpg',
    fallbackAccent: '#b83227',
    position: 'center 25%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },

  // Machines
  {
    id: 'builtin-red-f1-racer',
    name: 'Red F1 Racer',
    collection: 'Machines',
    src: 'assets/wallpapers/red-f1-racer.jpg',
    fallbackAccent: '#d62020',
    position: 'center center',
    fit: 'contain',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-porsche-gt3-rs',
    name: 'Porsche 911 GT3 RS',
    collection: 'Machines',
    src: 'assets/wallpapers/porsche-gt3-rs.jpg',
    fallbackAccent: '#c81e1e',
    position: 'center center',
    fit: 'contain',
    mediaType: 'image',
    builtin: true
  },

  // Wildlife & Nature
  {
    id: 'builtin-seven-horses',
    name: 'Seven Horses Sunset',
    collection: 'Wildlife & Nature',
    src: 'assets/wallpapers/seven-horses.jpg',
    fallbackAccent: '#cf741d',
    position: 'center 42%',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-forest-horse',
    name: 'Forest Horse',
    collection: 'Wildlife & Nature',
    src: 'assets/wallpapers/forest-horse.jpg',
    fallbackAccent: '#5d7c46',
    position: 'center center',
    fit: 'cover',
    tone: 'light',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-jungle-tiger',
    name: 'Jungle Tiger',
    collection: 'Wildlife & Nature',
    src: 'assets/wallpapers/jungle-tiger.jpg',
    fallbackAccent: '#d47422',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },

  // Dark Fantasy (previous dark scenes kept cleanly)
  {
    id: 'builtin-crimson-fuji',
    name: 'Crimson Fuji',
    collection: 'Dark Fantasy',
    src: 'assets/wallpapers/crimson-fuji.jpg',
    fallbackAccent: '#c13225',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-autumn-moon',
    name: 'Autumn Moon',
    collection: 'Dark Fantasy',
    src: 'assets/wallpapers/autumn-moon.jpg',
    fallbackAccent: '#915b36',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-cobalt-spirit',
    name: 'Cobalt Spirit',
    collection: 'Dark Fantasy',
    src: 'assets/wallpapers/cobalt-spirit.jpg',
    fallbackAccent: '#2563c1',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-sunlit-ridge',
    name: 'Sunlit Ridge',
    collection: 'Dark Fantasy',
    src: 'assets/wallpapers/sunlit-ridge.jpg',
    fallbackAccent: '#ba9345',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  },
  {
    id: 'builtin-ember-eclipse',
    name: 'Ember Eclipse',
    collection: 'Dark Fantasy',
    src: 'assets/wallpapers/ember-eclipse.jpg',
    fallbackAccent: '#c85a1c',
    position: 'center center',
    fit: 'cover',
    mediaType: 'image',
    builtin: true
  }
];

export const ACCENT_SWATCHES = [
  '#d92d38',
  '#f97316',
  '#eab308',
  '#84cc16',
  '#10b981',
  '#06b6d4',
  '#2563eb',
  '#8b5cf6',
  '#d946ef',
  '#e5e7eb'
];

export const DEFAULT_SETTINGS = {
  activeCategoryId: 'daily',
  activeWallpaperId: 'builtin-shivaji-maharaj',
  wallpaperFit: 'auto',   // 'auto' | 'cover' | 'contain'
  autoAccent: true,
  manualAccent: '#c46a24',
  extractedAccent: '#c46a24',
  layout: 'split',        // 'split' | 'left' | 'compact'
  glassMode: 'balanced',  // 'crystal' | 'balanced' | 'obsidian'
  glassBlur: 20,          // px
  glassOpacity: 0.48,     // 0.22 .. 0.88
  dim: 0.18,              // 0 .. 0.72
  vignette: 0.56,         // 0 .. 0.95
  bgBlur: 0,              // px
  cardWidth: 248,         // px
  showFavicons: true,
  showClock: false,
  showQuickSearch: true,
  showGoogleCorner: true,
  parallax: false,
  liveMode: true,         // smooth Ken Burns drift + breathing glow + ambient particles
  liveEffect: 'auto',     // 'auto' | 'embers' | 'petals' | 'dust' | 'rain' | 'off'
  liveIntensity: 0.55,    // 0 .. 1
  onboardingSeen: false
};

export function createSeedData() {
  const categories = [
    { id: 'home', name: 'Home', order: 0 },
    { id: 'dev', name: 'Dev & Code', order: 1 },
    { id: 'news', name: 'News & Reading', order: 2 },
    { id: 'daily', name: 'Daily', order: 3 },
    { id: 'learning', name: 'Learning', order: 4 },
    { id: 'shopping', name: 'Shopping', order: 5 },
    { id: 'entertainment', name: 'Entertainment', order: 6 },
    { id: 'work', name: 'Work', order: 7 },
    { id: 'workspace', name: 'Workspace', order: 8 }
  ];

  const groups = [
    { id: 'g-streaming', categoryId: 'daily', name: 'Streaming', column: 'left', order: 0, collapsed: false },
    { id: 'g-tech-news', categoryId: 'daily', name: 'Tech News', column: 'left', order: 1, collapsed: false },
    { id: 'g-gaming', categoryId: 'daily', name: 'Gaming', column: 'right', order: 0, collapsed: false },

    { id: 'g-essentials', categoryId: 'home', name: 'Essentials', column: 'left', order: 0, collapsed: false },
    { id: 'g-media', categoryId: 'home', name: 'Media', column: 'right', order: 0, collapsed: false },

    { id: 'g-dev-core', categoryId: 'dev', name: 'Core Tools', column: 'left', order: 0, collapsed: false },
    { id: 'g-dev-docs', categoryId: 'dev', name: 'Docs & Refs', column: 'right', order: 0, collapsed: false },

    { id: 'g-reading', categoryId: 'news', name: 'Top Reads', column: 'left', order: 0, collapsed: false },
    { id: 'g-news-sci', categoryId: 'news', name: 'Science & Tech', column: 'right', order: 0, collapsed: false },

    { id: 'g-courses', categoryId: 'learning', name: 'Courses', column: 'left', order: 0, collapsed: false },
    { id: 'g-practice', categoryId: 'learning', name: 'Practice', column: 'right', order: 0, collapsed: false },

    { id: 'g-shop', categoryId: 'shopping', name: 'Stores', column: 'left', order: 0, collapsed: false },

    { id: 'g-ent-video', categoryId: 'entertainment', name: 'Video & Film', column: 'left', order: 0, collapsed: false },
    { id: 'g-ent-music', categoryId: 'entertainment', name: 'Music & Audio', column: 'right', order: 0, collapsed: false },

    { id: 'g-work-apps', categoryId: 'work', name: 'Productivity', column: 'left', order: 0, collapsed: false },
    { id: 'g-work-design', categoryId: 'work', name: 'Design', column: 'right', order: 0, collapsed: false },

    { id: 'g-ws-ai', categoryId: 'workspace', name: 'AI Studio', column: 'left', order: 0, collapsed: false }
  ];

  const rawBookmarks = [
    ['g-streaming', 'Netflix', 'https://www.netflix.com'],
    ['g-streaming', 'YouTube', 'https://www.youtube.com'],
    ['g-streaming', 'Disney+', 'https://www.disneyplus.com'],
    ['g-streaming', 'JioHotstar', 'https://www.hotstar.com'],
    ['g-streaming', 'Prime Video', 'https://www.primevideo.com'],
    ['g-streaming', 'Max', 'https://www.max.com'],
    ['g-streaming', 'Apple TV+', 'https://tv.apple.com'],
    ['g-streaming', 'Hulu', 'https://www.hulu.com'],

    ['g-tech-news', 'Hacker News', 'https://news.ycombinator.com'],
    ['g-tech-news', 'Wired', 'https://www.wired.com'],
    ['g-tech-news', 'Ars Technica', 'https://arstechnica.com'],
    ['g-tech-news', 'The Verge', 'https://www.theverge.com'],
    ['g-tech-news', 'TechCrunch', 'https://techcrunch.com'],
    ['g-tech-news', 'MIT Tech Review', 'https://www.technologyreview.com'],

    ['g-gaming', 'Steam', 'https://store.steampowered.com'],
    ['g-gaming', 'Epic Games', 'https://store.epicgames.com'],
    ['g-gaming', 'GOG', 'https://www.gog.com'],
    ['g-gaming', 'Xbox Game Pass', 'https://www.xbox.com/xbox-game-pass'],
    ['g-gaming', 'PlayStation Store', 'https://store.playstation.com'],
    ['g-gaming', 'Nintendo eShop', 'https://www.nintendo.com/us/store'],
    ['g-gaming', 'IGN', 'https://www.ign.com'],

    ['g-essentials', 'Gmail', 'https://mail.google.com'],
    ['g-essentials', 'Google Calendar', 'https://calendar.google.com'],
    ['g-essentials', 'Google Drive', 'https://drive.google.com'],
    ['g-essentials', 'Notion', 'https://www.notion.so'],
    ['g-media', 'Spotify', 'https://open.spotify.com'],
    ['g-media', 'Twitch', 'https://www.twitch.tv'],
    ['g-media', 'Letterboxd', 'https://letterboxd.com'],

    ['g-dev-core', 'GitHub', 'https://github.com'],
    ['g-dev-core', 'CodePen', 'https://codepen.io'],
    ['g-dev-core', 'Vercel', 'https://vercel.com'],
    ['g-dev-core', 'Cloudflare', 'https://dash.cloudflare.com'],
    ['g-dev-docs', 'MDN Web Docs', 'https://developer.mozilla.org'],
    ['g-dev-docs', 'Chrome Extensions', 'https://developer.chrome.com/docs/extensions'],
    ['g-dev-docs', 'Can I Use', 'https://caniuse.com'],

    ['g-reading', 'Substack', 'https://substack.com'],
    ['g-reading', 'Medium', 'https://medium.com'],
    ['g-reading', 'Longreads', 'https://longreads.com'],
    ['g-news-sci', 'Quanta Magazine', 'https://www.quantamagazine.org'],
    ['g-news-sci', 'Nature', 'https://www.nature.com'],

    ['g-courses', 'Coursera', 'https://www.coursera.org'],
    ['g-courses', 'Khan Academy', 'https://www.khanacademy.org'],
    ['g-courses', 'MIT OpenCourseWare', 'https://ocw.mit.edu'],
    ['g-practice', 'LeetCode', 'https://leetcode.com'],
    ['g-practice', 'Exercism', 'https://exercism.org'],

    ['g-shop', 'Amazon', 'https://www.amazon.com'],
    ['g-shop', 'Apple Store', 'https://www.apple.com/store'],
    ['g-shop', 'B&H Photo', 'https://www.bhphotovideo.com'],

    ['g-ent-video', 'IMDb', 'https://www.imdb.com'],
    ['g-ent-video', 'MUBI', 'https://mubi.com'],
    ['g-ent-music', 'SoundCloud', 'https://soundcloud.com'],
    ['g-ent-music', 'Bandcamp', 'https://bandcamp.com'],

    ['g-work-apps', 'Linear', 'https://linear.app'],
    ['g-work-apps', 'Slack', 'https://app.slack.com'],
    ['g-work-apps', 'Google Docs', 'https://docs.google.com'],
    ['g-work-design', 'Figma', 'https://www.figma.com'],
    ['g-work-design', 'Dribbble', 'https://dribbble.com'],
    ['g-work-design', 'Unsplash', 'https://unsplash.com'],

    ['g-ws-ai', 'Gemini', 'https://gemini.google.com'],
    ['g-ws-ai', 'Google AI Studio', 'https://aistudio.google.com'],
    ['g-ws-ai', 'Hugging Face', 'https://huggingface.co']
  ];

  const groupToCategory = new Map(groups.map((g) => [g.id, g.categoryId]));
  const perGroupCount = new Map();
  const bookmarks = rawBookmarks.map(([groupId, title, url], i) => {
    const order = perGroupCount.get(groupId) || 0;
    perGroupCount.set(groupId, order + 1);
    return {
      id: `b-${i + 1}`,
      groupId,
      categoryId: groupToCategory.get(groupId),
      title,
      url,
      order,
      createdAt: Date.now()
    };
  });

  return { categories, groups, bookmarks };
}
