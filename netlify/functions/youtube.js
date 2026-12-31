// Netlify Function: returns the latest uploads from your YouTube channel as JSON,
// so the portfolio can attach build videos to projects automatically.
// Lives at /.netlify/functions/youtube. No API key needed: it reads the channel's public RSS feed.
// Optional environment variables in Netlify (Site settings > Environment variables):
//   YT_HANDLE      your handle without @ (default: obislab)
//   YT_CHANNEL_ID  your channel ID starting with UC (skips the lookup, most reliable)
// It also returns your channel's own description ("about"), so the site always shows what YouTube shows.

const HANDLE = (process.env.YT_HANDLE || 'obislab').replace(/^@/, '');
let cache = { at: 0, body: null, channelId: process.env.YT_CHANNEL_ID || '' };

const pick = (s, re) => { const m = s.match(re); return m ? m[1].trim() : ''; };
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const json = (status, body, maxAge) => ({
  statusCode: status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${maxAge}` },
  body
});

let plCache = {};

// ?playlist=PL... returns only that playlist's public videos (used for the Obi's Labs section).
async function playlistFeed(pl) {
  const hit = plCache[pl];
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return json(200, hit.body, 900);
  try {
    const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${pl}`)).text();
    const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
      id: pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/),
      title: decode(pick(e, /<title>([\s\S]*?)<\/title>/)),
      published: pick(e, /<published>([^<]+)<\/published>/)
    })).filter(v => /^[\w-]{11}$/.test(v.id));
    const body = JSON.stringify({ playlist: pl, videos });
    plCache[pl] = { at: Date.now(), body };
    return json(200, body, 900);
  } catch (err) {
    if (hit) return json(200, hit.body, 300);
    return json(502, JSON.stringify({ error: err.message }), 60);
  }
}

exports.handler = async (event) => {
  const pl = String((event && event.queryStringParameters && event.queryStringParameters.playlist) || '');
  if (pl) return /^(PL|UU|FL|OL)[\w-]{10,40}$/.test(pl) ? playlistFeed(pl) : json(400, JSON.stringify({ error: 'bad playlist id' }), 60);
  if (cache.body && Date.now() - cache.at < 15 * 60 * 1000) return json(200, cache.body, 900);
  try {
    let id = cache.channelId, about = '';
    try {
      const url = /^UC[\w-]{22}$/.test(id) ? `https://www.youtube.com/channel/${id}` : `https://www.youtube.com/@${encodeURIComponent(HANDLE)}`;
      const page = await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0', 'accept-language': 'en' } })).text();
      if (!/^UC[\w-]{22}$/.test(id)) id = pick(page, /"externalId":"(UC[\w-]{22})"/) || pick(page, /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || pick(page, /"channelId":"(UC[\w-]{22})"/);
      // The channel's own description, as YouTube shows it.
      const raw = pick(page, /"channelMetadataRenderer":\{"title":"[^"]*","description":"((?:[^"\\]|\\.)*)"/);
      if (raw) { try { about = JSON.parse('"' + raw + '"'); } catch { about = ''; } }
      if (!about) about = decode(pick(page, /<meta property="og:description" content="([^"]*)"/) || pick(page, /<meta name="description" content="([^"]*)"/));
      if (/^Enjoy the videos and music you love/i.test(about)) about = '';
    } catch (e) { if (!/^UC[\w-]{22}$/.test(id)) throw e; }
    if (!/^UC[\w-]{22}$/.test(id)) throw new Error('Could not find the channel ID for @' + HANDLE);
    const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)).text();
    const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
      id: pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/),
      title: decode(pick(e, /<title>([\s\S]*?)<\/title>/)),
      published: pick(e, /<published>([^<]+)<\/published>/),
      description: decode(pick(e, /<media:description>([\s\S]*?)<\/media:description>/))
    })).filter(v => /^[\w-]{11}$/.test(v.id));
    cache = { at: Date.now(), channelId: id, body: JSON.stringify({ channelId: id, about: about.trim(), videos }) };
    return json(200, cache.body, 900);
  } catch (err) {
    if (cache.body) return json(200, cache.body, 300);
    return json(502, JSON.stringify({ error: err.message }), 60);
  }
};
