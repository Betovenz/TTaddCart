// ====== 1) API: Check Product Link (POST) ======
const API_URL =
  "https://shop.tiktok.com/api/v1/streamer_desktop/product_link/check?user_language=th-TH&locale=th-TH&aid=253642&app_name=i18n_ecom_alliance&device_id=0&fp=verify_mluos684_ImMK6C9u_eTDI_4nYz_8sxb_XEZQ1dZHB8tK&device_platform=web&cookie_enabled=true&screen_width=1366&screen_height=768&browser_language=th-TH&browser_platform=Win32&browser_name=Mozilla&browser_version=5.0+(Windows+NT+10.0%3B+Win64%3B+x64)+AppleWebKit%2F537.36+(KHTML,+like+Gecko)+Chrome%2F145.0.0.0+Safari%2F537.36&browser_online=true&timezone_name=Asia%2FBangkok&page_scene=0&carrier_region=th&msToken=7GXdtDVO8AopedR0fqtdqyjcrkgNbtOietCSaa5sQNFybFyObQpsyIjeQaLi1som1ofv_JiinaaapdiF4Uuyc03mgiZs1F_r1csvi31xFMp2c-bCv7Nlo5FEJihNNFfXwS_pHef2&X-Bogus=DFSzswVLKzy7dBCFC7rFtW6-55Hk&X-Gnarly=M500/s2Hgl846JCpHUEPHrNxANkOmK1VfmGN85WkXnHw5tusYPUHG4umtMyGbf8nuuZbwgCcijrCfZBuqDzBWp3qSrBEZCqBUfQVz4CWGHWF91iaEw-zhcZSzIcglhNxgKdB0KiguxvqJP93DlLohMj2-3Xz7EiQKP/qWdWtR/sVmgg9CbjwETJHEydCrBUkaMa1Iz/AXTFX-WNgJIBxijqY8b/FfAv4Sz3qf5b-ul54qCvRzuVqZNAVtji3VQlad9AJ5OEc1LYFChqiMtY/W5OjCRLc1ab-zzK0P5Sayjt7";

// ====== 2) API: Showcase List (GET) ======
const SHOWCASE_BASE =
  "https://shop.tiktok.com/api/v1/streamer_desktop/showcase_product/list";

  // ====== 3) API: Add Showcase (POST) ======
const ADD_SHOWCASE_URL =
  "https://shop.tiktok.com/api/v1/streamer_desktop/showcase_product/add?..."; // ใส่ query เต็มของคุณ

  // ====== 4) API: Delete Showcase (POST) ======
const SHOWCASE_DELETE_URL = 
  "https://shop.tiktok.com/api/v1/streamer_desktop/showcase_product/delete?user_language=th-TH&locale=th-TH&aid=253642&app_name=i18n_ecom_alliance&device_id=0&fp=...&msToken=...&X-Bogus=...&X-Gnarly=...";

async function fetchShowcasePage(count, offset) {
  const url = `${SHOWCASE_BASE}?count=${count}&offset=${offset}&origin=2`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      accept: "application/json, text/plain, */*",
      referer: "https://shop.tiktok.com/streamer/showcase/product/list"
    },
    credentials: "include"
  });

  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { rawText: text }; }

  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.raw = data;
    throw err;
  }
  return data;
}

async function fetchShowcaseAll() {
  const count = 20;
  let offset = 0;
  const all = [];

  while (true) {
    const page = await fetchShowcasePage(count, offset);
    const products = page?.data?.products || [];
    if (!Array.isArray(products) || products.length === 0) break;

    all.push(...products);
    offset += count;
    if (offset > 5000) break;
  }

  return all;
}


// ====== 3) One message listener only ======
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      // A) Check TikTok Links
      if (msg?.type === "CHECK_TIKTOK_LINKS") {
        const body = { origin: 2, urls: msg.urls };

        const res = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain, */*",
            "x-tt-store-region": "th"
          },
          body: JSON.stringify(body),
          credentials: "include"
        });

        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { data = { rawText: text }; }

        if (!res.ok) {
          sendResponse({ ok: false, error: `HTTP ${res.status}`, raw: data });
          return;
        }

        sendResponse({ ok: true, data });
        return;
      }

      // B) Fetch Showcase All (paging by offset)
      if (msg?.type === "FETCH_SHOWCASE_ALL") {
        const items = await fetchShowcaseAll();
        sendResponse({ ok: true, items, raw: null });
        return;
      }

      // C) Add to Showcase
      if (msg?.type === "ADD_TO_SHOWCASE") {
        const res = await fetch(ADD_SHOWCASE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain, */*",
            "x-tt-store-region": "th"
          },
          body: JSON.stringify(msg.payload),
          credentials: "include"
        });

        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { data = { rawText: text }; }

        if (!res.ok) {
          sendResponse({ ok: false, error: `HTTP ${res.status}`, raw: data });
          return;
        }

        sendResponse({ ok: true, data });
        return;
      }

      if (msg?.type === "DELETE_FROM_SHOWCASE") {
        try {
          const res = await fetch(SHOWCASE_DELETE_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json, text/plain, */*",
              "x-tt-store-region": "th",
            },
            body: JSON.stringify(msg.payload),
            credentials: "include",
          });

          const text = await res.text();
          let data;
          try { data = JSON.parse(text); } catch { data = { rawText: text }; }

          if (!res.ok) {
            sendResponse({ ok: false, error: `HTTP ${res.status}`, raw: data });
            return;
          }

          sendResponse({ ok: true, data });
        } catch (e) {
          sendResponse({ ok: false, error: String(e?.message || e) });
        }
        return true; // keep channel open for async
      }

      // Unknown
      sendResponse({ ok: false, error: "Unknown message type" });
    } catch (e) {
      sendResponse({ ok: false, error: e?.message || String(e), raw: e?.raw });
    }
  })();

  return true; // keep channel open for async
});

