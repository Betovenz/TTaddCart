const $ = (id) => document.getElementById(id);

/* ================================
   URL PARSER
================================ */

function parseUrls(text) {
  const parts = text
    .split(/[\n,\s]+/g)
    .map(s => s.trim())
    .filter(Boolean);

  const urls = [];
  const seen = new Set();

  for (const p of parts) {
    let url = "";

    // หาเลขชุดยาวที่สุด/ชุดแรกที่ดูเป็น product id
    const idMatch = p.match(/\d{16,}/);

    if (idMatch) {
      url = `https://www.tiktok.com/view/product/${idMatch[0]}`;
    } else if (/^https?:\/\//i.test(p)) {
      url = p;
    } else {
      url = `https://${p}`;
    }

    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }

  return urls;
}

/* ================================
   SELECT COUNT + TOGGLE
================================ */

function updateSelectedCount() {
  const countEl = $("selectedCount");
  if (!countEl) return;

  const checked = document.querySelectorAll(".product-checkbox:checked");
  countEl.textContent = checked.length;
}

function updateToggleButton() {
  const toggleBtn = $("toggleSelectBtn");
  if (!toggleBtn) return;

  const all = document.querySelectorAll(".product-checkbox");
  const checked = document.querySelectorAll(".product-checkbox:checked");

  if (all.length === 0) {
    toggleBtn.textContent = "เลือกทั้งหมด";
    toggleBtn.disabled = true;
    return;
  }

  toggleBtn.disabled = false;
  toggleBtn.textContent =
    checked.length === all.length
      ? "ยกเลิกทั้งหมด"
      : "เลือกทั้งหมด";
}

/* ================================
   MAP + RENDER
================================ */

function mapProducts(data) {
  const results = data?.data?.results || [];
  const items = [];

  for (const r of results) {
    const p = r?.product_info?.closed_loop_product;
    if (!p) continue;

    const aff = p?.affiliate_info || {};
    const commissionRateRaw = Number(aff?.commission_rate || 0);

    items.push({
      image: p?.cover?.url_list?.[0] || "",
      title: p?.title || "-",
      productid: p?.product_id || "-",
      price: p?.format_price || "-",
      commission: aff?.commission_with_currency || "-",
      commissionPercent: commissionRateRaw / 100,
      stock: p?.stock_num ?? "-",
      url: r?.original_url || ""
    });
  }

  return items;
}

function renderResults(items) {
  const results = $("results");
  results.innerHTML = "";

  if (!items.length) {
    results.innerHTML = `<div class="status bad">ไม่พบสินค้า</div>`;
    updateSelectedCount();
    updateToggleButton();
    return;
  }

  for (const it of items) {
    const productUrl = `https://www.tiktok.com/view/product/${it.productid}`;

    const card = document.createElement("div");
    card.className = "card";

    card.innerHTML = `
      <input type="checkbox"
        class="product-checkbox"
        value="${it.productid}"
        style="margin-top:6px; transform:scale(1.2);" />

      <a href="${productUrl}" target="_blank">
        <img class="thumb" src="${it.image}" />
      </a>

      <div style="min-width:0;">
        <a class="pTitle linkTitle" href="${productUrl}" target="_blank">
          ${it.title}
        </a>
        <div class="pMeta">ราคา: ${it.price}</div>
        <div class="pMeta">ค่าคอม: ${it.commission}</div>
        <div class="pMeta">% คอม: ${it.commissionPercent}%</div>
        <div class="pMeta">คงเหลือ: ${it.stock}</div>
        <div class="pUrl">${productUrl}</div>
      </div>
    `;

    results.appendChild(card);
  }

  updateSelectedCount();
  updateToggleButton();
}

/* ================================
   CHECK LINKS
================================ */

async function checkLinks() {
  const urls = parseUrls($("urls").value);

  $("rawJson").textContent = "";
  $("results").innerHTML = "";
  $("status").classList.remove("bad");

  if (!urls.length) {
    $("status").classList.add("bad");
    $("status").textContent = "กรุณาใส่ลิงก์อย่างน้อย 1 ลิงก์";
    return;
  }

  $("status").textContent = `กำลังเช็ค ${urls.length} ลิงก์...`;

  try {
    const resp = await chrome.runtime.sendMessage({
      type: "CHECK_TIKTOK_LINKS",
      urls
    });

    if (!resp?.ok) {
      throw new Error(resp?.error || "unknown error");
    }

    $("status").textContent = "เช็คสำเร็จ ✅";
    $("rawJson").textContent = JSON.stringify(resp.data, null, 2);

    const products = mapProducts(resp.data);
    renderResults(products);

  } catch (e) {
    $("status").classList.add("bad");
    $("status").textContent = `Error: ${e?.message || e}`;
  }
}

/* ================================
   ADD TO SHOWCASE
================================ */

const MAIN_PLAN_ID = "115029389253";

function getSelectedProductIds() {
  const checked = document.querySelectorAll(".product-checkbox:checked");
  return [...checked].map(cb => cb.value);
}

async function addToShowcase(productIds) {
  const payload = {
    product_info: productIds.map(pid => ({
      product_id: pid,
      source_from: 2,
      main_plan_id: MAIN_PLAN_ID,
      isv_id: ""
    }))
  };

  const resp = await chrome.runtime.sendMessage({
    type: "ADD_TO_SHOWCASE",
    payload
  });

  if (!resp?.ok) {
    throw new Error(resp?.error || "Add showcase failed");
  }

  return resp.data;
}

/* ================================
   EVENTS
================================ */

$("checkBtn")?.addEventListener("click", checkLinks);

$("clearBtn")?.addEventListener("click", () => {
  $("urls").value = "";
  $("status").textContent = "";
  $("results").innerHTML = "";
  $("rawJson").textContent = "";
  updateSelectedCount();
  updateToggleButton();
});

document.addEventListener("DOMContentLoaded", () => {

  // Toggle select all
  const toggleBtn = $("toggleSelectBtn");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const all = document.querySelectorAll(".product-checkbox");

      if (all.length === 0) {
        updateToggleButton();
        return;
      }

      const checked = document.querySelectorAll(".product-checkbox:checked");
      const isAllSelected = checked.length === all.length;

      all.forEach(cb => cb.checked = !isAllSelected);

      updateSelectedCount();
      updateToggleButton();
    });
  }

  // Copy selected
  $("copySelectedBtn")?.addEventListener("click", async () => {
    const checked = document.querySelectorAll(".product-checkbox:checked");
    if (!checked.length) return alert("กรุณาเลือกสินค้า");

    const links = [...checked].map(cb =>
      `https://www.tiktok.com/view/product/${cb.value}`
    );

    await navigator.clipboard.writeText(links.join("\n"));
    alert(`คัดลอกแล้ว ${links.length} ลิงก์`);
  });

  // Add showcase
  $("addShowcaseBtn")?.addEventListener("click", async () => {
    const ids = getSelectedProductIds();
    if (!ids.length) return alert("กรุณาเลือกสินค้า");

    try {
      await addToShowcase(ids);
      alert(`เพิ่มเข้า Showcase สำเร็จ (${ids.length} รายการ)`);
    } catch (err) {
      alert("เพิ่มไม่สำเร็จ: " + err.message);
    }
  });

  // Update when checkbox changes
  document.addEventListener("change", (e) => {
    if (e.target.classList.contains("product-checkbox")) {
      updateSelectedCount();
      updateToggleButton();
    }
  });

});