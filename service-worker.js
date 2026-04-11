// service-worker.js - خدمة العامل لتخزين الملفات مؤقتاً ودعم العمل دون اتصال

const CACHE_NAME = 'pharmacy-manager-v1.0.0';
const OFFLINE_URL = 'offline.html';

// الملفات التي سيتم تخزينها مؤقتاً عند التثبيت
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  'https://unpkg.com/dexie@3.2.3/dist/dexie.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/quagga/0.12.1/quagga.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.29/jspdf.plugin.autotable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js'
];

// تثبيت الـ Service Worker وتخزين الملفات الأساسية
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] Caching app shell');
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => {
        console.log('[Service Worker] Skip waiting');
        return self.skipWaiting();
      })
  );
});

// تفعيل الـ Service Worker وتنظيف التخزين المؤقت القديم
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(keyList.map((key) => {
        if (key !== CACHE_NAME) {
          console.log('[Service Worker] Removing old cache', key);
          return caches.delete(key);
        }
      }));
    }).then(() => {
      console.log('[Service Worker] Claiming clients');
      return self.clients.claim();
    })
  );
});

// استراتيجية: Cache First ثم الشبكة مع صفحة Offline عند الفشل
self.addEventListener('fetch', (event) => {
  // تجاهل طلبات analytics و non-GET
  if (event.request.method !== 'GET' || event.request.url.includes('analytics')) {
    return;
  }

  // تجاهل طلبات IndexedDB
  if (event.request.url.includes('indexeddb')) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          // إرجاع النسخة المخزنة مؤقتاً
          return cachedResponse;
        }

        // محاولة جلب من الشبكة
        return fetch(event.request)
          .then((response) => {
            // التحقق من صحة الاستجابة
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // تخزين نسخة من الاستجابة في cache
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // في حالة فشل الشبكة، عرض صفحة Offline للطلبات الملاحية (HTML)
            if (event.request.headers.get('accept').includes('text/html')) {
              return caches.match(OFFLINE_URL);
            }
            // للملفات الأخرى، نعيد استجابة فارغة أو يمكن إرجاع placeholder
            return new Response('غير متصل بالإنترنت', {
              status: 503,
              statusText: 'Service Unavailable',
              headers: new Headers({ 'Content-Type': 'text/plain' })
            });
          });
      })
  );
});

// الاستماع لرسائل من الصفحة (مثل تحديث التخزين)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// مزامنة الخلفية (Background Sync) - للطلبات الفاشلة
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-medicines') {
    console.log('[Service Worker] Background sync for medicines');
    event.waitUntil(syncMedicines());
  }
});

async function syncMedicines() {
  // يمكن تنفيذ منطق لمزامنة الأدوية مع الخادم لاحقاً
  console.log('Syncing medicines...');
  return Promise.resolve();
}
