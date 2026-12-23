/* قصر الحواديت — service worker
   يخزّن الصفحة وأيقوناتها ليعمل التطبيق بلا إنترنت.
   مهم: لا يحذف إلا الكاشات التي تبدأ بـ qasr- لأن تطبيقات جرجس الأخرى
   (دفتر، سراج، تاريخ الكنيسة…) تتشارك نفس النطاق gergess1974.github.io.
   عند أي تحديث للصفحة: غيّر VERSION من 'v1' إلى 'v2' وهكذا. */
const VERSION = 'v2';
const CACHE = 'qasr-al-hawadeet-' + VERSION;
const PREFIX = 'qasr-';

/* الأساسي: لو غاب واحد منهما يفشل التثبيت كله */
const CORE = ['./', './index.html'];
/* الباقي: يُخزَّن كل ملف على حدة، فلو نقص ملف لا يتوقف التطبيق */
const EXTRA = ['./manifest.webmanifest', './icon-192-c16b4e50.png', './icon-512-14631f07.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' })));
    await Promise.all(EXTRA.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (err) { /* ملف اختياري */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE)
          .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // رابط ماسنجر وغيره يذهب للشبكة كما هو

  /* فتح الصفحة: نحاول الشبكة أولًا (لنصل لأي تحديث)، ولو لا يوجد إنترنت نعرض النسخة المحفوظة */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (err) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) ||
               (await cache.match('./')) ||
               new Response('لا يوجد اتصال بالإنترنت. افتح الصفحة مرة واحدة مع الإنترنت ثم تعمل بعدها بلا إنترنت.', {
                 status: 200,
                 headers: { 'Content-Type': 'text/html; charset=utf-8' }
               });
      }
    })());
    return;
  }

  /* الأيقونات والمانيفست: من الكاش أولًا */
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok && fresh.type === 'basic') {
        cache.put(request, fresh.clone());
      }
      return fresh;
    } catch (err) {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
