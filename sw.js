
/* Offline support is limited to this explicitly public ChYHab static shell.
   API, wallet, authentication, coach, personal data and arbitrary requests are never cached. */
const SCOPE_URL = new URL(self.registration.scope);
const CACHE_PREFIX = 'nvu-chyhab-public:' + encodeURIComponent(SCOPE_URL.href) + ':';
const CACHE_NAME = CACHE_PREFIX + 'v4';
const LEGACY_CACHE_NAME = 'chyhab-pwa-v1';
const CORE_ASSETS = [
  "./",
  "./index.html",
  "manifest.json",
  "css/base.css",
  "css/components.css",
  "css/screens.css?v=2",
  "css/extra.css?v=33",
  "css/upgrade.css?v=5",
  "css/game-font.css",
  "css/practice.css",
  "css/arcade.css?v=6",
  "css/meteor.css?v=3",
  "css/word-flip.css?v=2",
  "css/wallet.css",
  "css/buddy.css?v=2",
  "bloomville/css/bloomville.css?v=18",
  "js/data.js?v=1",
  "js/game-pool.js",
  "js/word-flip.js",
  "js/game-rewards.js",
  "js/wallet.js",
  "js/flip-rules.js",
  "js/flip-online.js",
  "js/word-flip-game.js?v=2",
  "js/app.js?v=10",
  "js/arcade.js?v=2",
  "js/buddy-feedback.js",
  "js/buddy-local.js",
  "js/buddy.js",
  "js/practice.js",
  "bloomville/config.js?v=1",
  "bloomville/js/hub.js?v=1",
  "bloomville/js/state.js?v=3",
  "bloomville/js/garden.js?v=6",
  "bloomville/js/daily.js?v=2",
  "bloomville/js/net.js?v=1",
  "bloomville/js/market_friends.js?v=2",
  "bloomville/js/clan.js?v=5",
  "js/nvu-learning-engine.js",
  "js/nvu-coach.js",
  "js/nvu-game-progression.js",
  "js/nvu-evidence.js",
  "js/nvu-beta-hub.js",
  "css/nvu-beta-hub.css",
  "assets/pwa/icon-192.png",
  "assets/pwa/icon-512.png",
  "assets/logo.svg",
  "assets/mascots/chy_waving.png",
  "assets/mascots/chy_reading.webp",
  "assets/mascots/chy_winner.png",
  "assets/nunito-latin-wght-normal.woff2",
  "assets/nunito-vietnamese-wght-normal.woff2"
];
const OPTIONAL_PUBLIC_ASSETS = [
  "assets/3d_icons/avatar_bird_3d.webp?v=10",
  "assets/3d_icons/avatar_cat_3d.webp?v=10",
  "assets/3d_icons/avatar_chy_3d.webp?v=10",
  "assets/3d_icons/bell_3d.webp?v=10",
  "assets/3d_icons/calendar_3d.webp?v=10",
  "assets/3d_icons/chart_3d.webp?v=10",
  "assets/3d_icons/checklist_3d.webp?v=10",
  "assets/3d_icons/flame_3d.png?v=10",
  "assets/3d_icons/medal_bronze_3d.png?v=10",
  "assets/3d_icons/medal_gold_3d.png?v=10",
  "assets/3d_icons/medal_silver_3d.png?v=10",
  "assets/3d_icons/nav_games_3d.webp?v=10",
  "assets/3d_icons/nav_home_3d.webp?v=10",
  "assets/3d_icons/nav_profile_3d.png?v=10",
  "assets/3d_icons/nav_shop_3d.webp?v=10",
  "assets/3d_icons/nav_study_3d.webp?v=10",
  "assets/3d_icons/three_hearts_3d.png?v=10",
  "assets/3d_icons/trophy_3d.webp?v=10",
  "assets/icons/reward_medal.png?v=2",
  "assets/icons/reward_ranking.png?v=2",
  "assets/icons/reward_streak.png?v=2",
  "assets/icons/reward_trophy.png?v=2",
  "assets/3d_icons/arrow_left_3d.png",
  "assets/3d_icons/arrow_right_3d.png",
  "assets/3d_icons/avatar_bird_3d.webp",
  "assets/3d_icons/avatar_bunny_3d.webp",
  "assets/3d_icons/avatar_cat_3d.webp",
  "assets/3d_icons/avatar_chy_3d.webp",
  "assets/3d_icons/bell_3d.webp",
  "assets/3d_icons/calendar_3d.webp",
  "assets/3d_icons/calendar_active_3d.webp",
  "assets/3d_icons/capsule_badge_3d.webp",
  "assets/3d_icons/chart_3d.webp",
  "assets/3d_icons/chart_bars_orange_3d.png",
  "assets/3d_icons/checklist_3d.webp",
  "assets/3d_icons/dropdown_chevron_3d.png",
  "assets/3d_icons/flame_3d.png",
  "assets/3d_icons/mascot_chy_standing_sheet2.webp",
  "assets/3d_icons/medal_bronze_3d.png",
  "assets/3d_icons/medal_gold_3d.png",
  "assets/3d_icons/medal_silver_3d.png",
  "assets/3d_icons/nav_games_3d.webp",
  "assets/3d_icons/nav_home_3d.webp",
  "assets/3d_icons/nav_profile_3d.png",
  "assets/3d_icons/nav_shop_3d.webp",
  "assets/3d_icons/nav_study_3d.webp",
  "assets/3d_icons/star_3d.png",
  "assets/3d_icons/three_hearts_3d.png",
  "assets/3d_icons/trophy_3d.webp",
  "assets/avatar_chy.webp",
  "assets/avatar_guru.png",
  "assets/avatar_habby.png",
  "assets/cast.webp",
  "assets/home_banner_bg.webp",
  "assets/home_banner_exact_2x.webp",
  "assets/home_banner_original_2x.webp",
  "assets/icons/action_back.png",
  "assets/icons/action_bookmark.webp",
  "assets/icons/action_bookmark_filled.png",
  "assets/icons/action_download.png",
  "assets/icons/action_flip.webp",
  "assets/icons/action_forward.png",
  "assets/icons/action_heart.png",
  "assets/icons/action_retry.png",
  "assets/icons/action_settings.webp",
  "assets/icons/action_share.png",
  "assets/icons/action_upload.webp",
  "assets/icons/ai_assistant.png",
  "assets/icons/ai_learning_goal.png",
  "assets/icons/ai_learning_path.png",
  "assets/icons/ai_mistake_analysis.png",
  "assets/icons/arrow_next_btn.webp",
  "assets/icons/arrow_prev_btn.webp",
  "assets/icons/audio_play_btn.webp",
  "assets/icons/book_destination_b1.webp",
  "assets/icons/book_destination_b2.webp",
  "assets/icons/book_evinu_advanced.webp",
  "assets/icons/book_evinu_elementary.webp",
  "assets/icons/book_evinu_intermediate.webp",
  "assets/icons/book_evinu_upper.webp",
  "assets/icons/book_illustration.png",
  "assets/icons/bookstore_illustration.webp",
  "assets/icons/cefr_a1.png",
  "assets/icons/cefr_a2.png",
  "assets/icons/cefr_b1.png",
  "assets/icons/cefr_b2.png",
  "assets/icons/cefr_c1.png",
  "assets/icons/cefr_c2.png",
  "assets/icons/flashcard_set_tag.webp",
  "assets/icons/mode_choose_set.webp",
  "assets/icons/nav_add.webp",
  "assets/icons/nav_filter.webp",
  "assets/icons/nav_games.png",
  "assets/icons/nav_home.png",
  "assets/icons/nav_notifications.png",
  "assets/icons/nav_profile.png",
  "assets/icons/nav_search.webp",
  "assets/icons/nav_shop.png",
  "assets/icons/nav_study.png",
  "assets/icons/practice_choose_meaning.webp",
  "assets/icons/practice_complete_sentence.webp",
  "assets/icons/practice_fill_paragraph.webp",
  "assets/icons/practice_flashcard.webp",
  "assets/icons/practice_listen_write.webp",
  "assets/icons/practice_pronunciation.webp",
  "assets/icons/practice_typing.webp",
  "assets/icons/practice_write_sentence.webp",
  "assets/icons/pron_bookmark.webp",
  "assets/icons/pron_listen_circle.webp",
  "assets/icons/pron_mic_circle.webp",
  "assets/icons/pron_score_excellent.webp",
  "assets/icons/pron_score_failed.webp",
  "assets/icons/pron_score_good.webp",
  "assets/icons/pron_score_improve.webp",
  "assets/icons/reward_level.png",
  "assets/icons/reward_medal.png",
  "assets/icons/reward_ranking.png",
  "assets/icons/reward_streak.png",
  "assets/icons/reward_trophy.png",
  "assets/icons/reward_xp.png",
  "assets/icons/study_grammar_books.webp",
  "assets/icons/study_listen.webp",
  "assets/icons/study_read.webp",
  "assets/icons/study_speak.webp",
  "assets/icons/study_vocabulary.webp",
  "assets/icons/study_write.webp",
  "assets/icons/suggest_communication.webp",
  "assets/icons/suggest_travel.webp",
  "assets/icons/vocab_learn_open_book.webp",
  "assets/icons/vocab_my_sets.webp",
  "assets/icons/vocab_set_books.webp",
  "assets/mascot_home_standing.webp",
  "assets/mascot_standing_transparent.webp",
  "assets/mascots/chy_listening.webp",
  "assets/mascots/chy_peek.webp",
  "assets/mascots/chy_waving.webp",
  "assets/mascots/chy_winner.webp",
  "assets/mascots/orange_friend.webp",
  "assets/mascots/pear_friend.webp",
  "assets/mascots/sprout_bear_clean.webp",
  "assets/meteor-expressions.webp",
  "assets/word-flip-cast.webp",
  "assets/word-flip-garden.webp",
  "assets/world.webp",
  "bloomville/assets/flowers/daisy.webp",
  "bloomville/assets/flowers/hibiscus.webp",
  "bloomville/assets/flowers/hydrangea.webp",
  "bloomville/assets/flowers/lavender.webp",
  "bloomville/assets/flowers/lily.webp",
  "bloomville/assets/flowers/rose.webp",
  "bloomville/assets/flowers/sunflower.webp",
  "bloomville/assets/flowers/tulip.webp",
  "bloomville/assets/games/bloomville.webp",
  "bloomville/assets/games/chybuddy.webp",
  "bloomville/assets/games/chyhab_dash.webp",
  "bloomville/assets/games/meteor_blast.webp",
  "bloomville/assets/games/sandwich_rush.webp",
  "bloomville/assets/games/word_flip.webp",
  "bloomville/assets/garden_bg.jpg",
  "bloomville/assets/seeds/daisy.png",
  "bloomville/assets/seeds/hydrangea.png",
  "bloomville/assets/seeds/lavender.png",
  "bloomville/assets/seeds/lily.png",
  "bloomville/assets/seeds/marigold.png",
  "bloomville/assets/seeds/orchid.png",
  "bloomville/assets/seeds/rose.png",
  "bloomville/assets/seeds/sakura.png",
  "bloomville/assets/seeds/sunflower.png",
  "bloomville/assets/seeds/tulip.png",
  "bloomville/assets/social/av_elara.webp",
  "bloomville/assets/social/av_felix.webp",
  "bloomville/assets/social/av_luna.webp",
  "bloomville/assets/social/av_me.webp",
  "bloomville/assets/social/av_mira.webp",
  "bloomville/assets/social/av_orion.webp",
  "bloomville/assets/social/av_rylan.webp",
  "bloomville/assets/social/av_sylvia.webp",
  "bloomville/assets/social/ba1.webp",
  "bloomville/assets/social/ba2.webp",
  "bloomville/assets/social/banner4.png",
  "bloomville/assets/social/banner5.png",
  "bloomville/assets/social/banner6.png",
  "bloomville/assets/social/banner7.png",
  "bloomville/assets/social/banner8.png",
  "bloomville/assets/social/basket.webp",
  "bloomville/assets/social/book.png",
  "bloomville/assets/social/can.png",
  "bloomville/assets/social/chibi/c1.webp",
  "bloomville/assets/social/chibi/c2.webp",
  "bloomville/assets/social/chibi/c3.webp",
  "bloomville/assets/social/chibi/c4.webp",
  "bloomville/assets/social/chibi/c5.webp",
  "bloomville/assets/social/chibi/c6.webp",
  "bloomville/assets/social/clan_forest.jpg",
  "bloomville/assets/social/clan_forest2.jpg",
  "bloomville/assets/social/clan_forest_full.jpg",
  "bloomville/assets/social/coins.png",
  "bloomville/assets/social/ex1.webp",
  "bloomville/assets/social/ex2.webp",
  "bloomville/assets/social/flag.png",
  "bloomville/assets/social/flower.png",
  "bloomville/assets/social/frame.webp",
  "bloomville/assets/social/gems.png",
  "bloomville/assets/social/gift.png",
  "bloomville/assets/social/hydra.png",
  "bloomville/assets/social/orchid.png",
  "bloomville/assets/social/outfit.png",
  "bloomville/assets/social/podium.jpg",
  "bloomville/assets/social/premium.png",
  "bloomville/assets/social/rose.png",
  "bloomville/assets/social/ru1.webp",
  "bloomville/assets/social/ru2.webp",
  "bloomville/assets/social/shield.png",
  "bloomville/assets/social/sign_friends.webp",
  "bloomville/assets/social/st1.webp",
  "bloomville/assets/social/st2.webp",
  "bloomville/assets/social/st3.webp",
  "bloomville/assets/social/st4.webp",
  "bloomville/assets/social/tasks.png",
  "bloomville/assets/social/tree.png",
  "bloomville/assets/social/tree_legendary.jpg",
  "bloomville/assets/social/trophy.png",
  "bloomville/assets/social/tulips.webp",
  "bloomville/assets/social/water.png",
  "bloomville/assets/ui/balloon.webp",
  "bloomville/assets/ui/bed_empty.png",
  "bloomville/assets/ui/btn_bell.png",
  "bloomville/assets/ui/btn_events.webp",
  "bloomville/assets/ui/btn_mail.png",
  "bloomville/assets/ui/btn_rewards.webp",
  "bloomville/assets/ui/btn_tasks.webp",
  "bloomville/assets/ui/event_christmas.jpg",
  "bloomville/assets/ui/home_sign.webp",
  "bloomville/assets/ui/hud_avatar.webp",
  "bloomville/assets/ui/hud_xp.webp",
  "bloomville/assets/ui/ic_calendar.png",
  "bloomville/assets/ui/ic_cart.png",
  "bloomville/assets/ui/ic_flower.png",
  "bloomville/assets/ui/ic_gift.png",
  "bloomville/assets/ui/ic_hammer.png",
  "bloomville/assets/ui/ic_home.png",
  "bloomville/assets/ui/ic_shirt.png",
  "bloomville/assets/ui/ic_ticket_flower.png",
  "bloomville/assets/ui/market_stall.webp",
  "bloomville/assets/ui/nav_clan.webp",
  "bloomville/assets/ui/nav_collection.webp",
  "bloomville/assets/ui/nav_friends.webp",
  "bloomville/assets/ui/nav_upgrade.webp",
  "bloomville/assets/ui/pill_body_gem.png",
  "bloomville/assets/ui/pill_body_water.png",
  "bloomville/assets/ui/pill_coin.png",
  "bloomville/assets/ui/pill_gem.png",
  "bloomville/assets/ui/pill_heart.png",
  "bloomville/assets/ui/pill_water.png",
  "bloomville/assets/ui/t_balloon.png",
  "bloomville/assets/ui/t_balloons.png",
  "bloomville/assets/ui/t_basket.png",
  "bloomville/assets/ui/t_can.png",
  "bloomville/assets/ui/t_friends.png",
  "bloomville/assets/ui/t_market.png",
  "bloomville/assets/ui/t_sign.png",
  "bloomville/assets/ui/t_upgrade.png",
  "bloomville/assets/ui/ticket_outfit.webp",
  "bloomville/assets/ui/ticket_premium.webp",
  "bloomville/assets/ui/vine.webp"
];
const PUBLIC_URLS = new Set([...CORE_ASSETS, ...OPTIONAL_PUBLIC_ASSETS]
  .map(p => new URL(p, SCOPE_URL).href));

function publicRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== SCOPE_URL.origin || !PUBLIC_URLS.has(url.href)) return false;
  if (url.username || url.password || url.hash) return false;
  if (request.headers.has('authorization') || request.headers.has('range') ||
      request.headers.has('cookie') || request.headers.has('x-api-key') ||
      request.headers.has('proxy-authorization')) return false;
  // A normal browser reload carries cache=reload/no-cache. Exact public assets
  // still go network-first anonymously; on network failure their scoped public copy may be used.
  // Never intercept requests asking for no-store, private, or any credentials.
  if (request.cache === 'no-store') return false;
  if (/\b(?:no-store|private)\b/i.test(request.headers.get('cache-control') || '')) return false;
  return true;
}
function expectedMime(url, mime) {
  const path = new URL(url).pathname;
  if (path.endsWith('/') || path.endsWith('.html')) return /^text\/html(?:;|$)/i.test(mime);
  if (path.endsWith('.js')) return /^(?:text|application)\/(?:javascript|ecmascript)(?:;|$)/i.test(mime);
  if (path.endsWith('.css')) return /^text\/css(?:;|$)/i.test(mime);
  if (path.endsWith('.json')) return /^application\/(?:manifest\+json|json)(?:;|$)/i.test(mime);
  if (path.endsWith('.woff2')) return /^(?:font\/woff2|application\/(?:font-woff2|octet-stream))(?:;|$)/i.test(mime);
  if (/\.(?:png|webp|jpg|jpeg|svg)$/i.test(path)) return /^image\/(?:png|webp|jpeg|svg\+xml)(?:;|$)/i.test(mime);
  return false;
}
function cacheable(response, url) {
  if (!response || response.status !== 200 || response.redirected ||
      response.type !== 'basic' || response.url !== url ||
      !expectedMime(url, response.headers.get('content-type') || '')) return false;
  const h = response.headers;
  if (/\b(?:no-store|private|no-cache)\b/i.test(h.get('cache-control') || '') ||
      /\bno-cache\b/i.test(h.get('pragma') || '') || h.has('set-cookie')) return false;
  const vary = (h.get('vary') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return vary.every(s => s === 'accept-encoding');
}
function anonymousFetch(url) {
  // No cookies/Authorization or user request headers are forwarded to the cache source.
  // The app shell and listed assets must be genuinely public, not auth-gated HTML.
  return fetch(url, { method:'GET', credentials:'omit', cache:'no-store', redirect:'manual', referrerPolicy:'no-referrer' });
}
self.addEventListener('install', event => {
  // All required shell files must be valid. A failed precache must fail installation.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      for (const item of CORE_ASSETS) {
        const href = new URL(item, SCOPE_URL).href;
        const response = await anonymousFetch(href);
        if (!cacheable(response, href)) throw new Error('Invalid public core asset: ' + item);
        await cache.put(href, response);
      }
    } catch (err) {
      await caches.delete(CACHE_NAME);
      throw err;
    }
    // Do not force skipWaiting: avoid changing versions inside running clients.
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME &&
      ((k.startsWith(CACHE_PREFIX) && /^v[0-9]+$/.test(k.slice(CACHE_PREFIX.length))) ||
        // Exact, known legacy cache on root-only deployment; never inspect/use it.
       (SCOPE_URL.pathname === '/' && k === LEGACY_CACHE_NAME)))
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (!publicRequest(event.request)) return; // normal browser networking, including all APIs.
  const href = event.request.url;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    let response;
    try {
      response = await anonymousFetch(href);
    } catch (err) {
      // Only a network failure uses offline fallback. Redirect responses are handled separately below.
      // Network-error fallback reads only this version; stale private/API legacy entries cannot be reached.
      const stored = await cache.match(href);
      if (stored && cacheable(stored, href)) return stored;
      return new Response('Offline. Connect to the internet to load this asset.', {
        status:503, headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
      });
    }
    if (cacheable(response, href)) {
      try { await cache.put(href, response.clone()); } catch (_) { /* storage quota: online response remains usable */ }
    } else {
      // A successful private/no-store response or error must never expose an older cached copy.
      try { await cache.delete(href); } catch (_) { /* cache unavailable */ }
      if (response.type === 'opaqueredirect' || response.redirected || [301,302,303,307,308].includes(response.status)) {
        // Redirects may lead to an authenticated page. Preserve browser request semantics, without caching it.
        return fetch(event.request);
      }
    }
    return response;
  })());
});
