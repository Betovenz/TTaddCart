const $ = (id) => document.getElementById(id);

let stopFlag = false;

function normalizeShowcaseProduct(p) {
  const image = p?.cover?.url_list?.[0] || "";              // cover.url_list[0]
  const title = p?.title || "-";                            // title
  const productid = p?.product_id || "-";                   // product_id
  const price = p?.format_available_price || "-";           // format_available_price

  // affiliate_info.commission_with_currency / commission_rate
  const aff = p?.affiliate_info || {};
  const commission = aff?.commission_with_currency || "-";  // commission_with_currency
  const commissionRateRaw = Number(aff?.commission_rate || 0);
  const commissionPercent = commissionRateRaw / 100;        // 1000 -> 10

  const stock = (p?.stock_num ?? "-");                      // stock_num

  return { image, title, productid, price, commission, commissionPercent, stock };
}

function renderResults(items) {
  const results = document.getElementById("results");
  results.innerHTML = "";

  if (!items.length) {
    results.innerHTML = `<div class="status bad">ไม่พบสินค้าในผลลัพธ์</div>`;
    return;
  }

  for (const it of items) {
    const productUrl = `https://www.tiktok.com/view/product/${it.productid}`;

    const card = document.createElement("div");
    card.className = "card";
    
    card.innerHTML = `
      <input
        type="checkbox"
        class="product-checkbox"
        value="${it.productid}"
        style="margin-top:6px; transform:scale(1.2);"
      />

      <!-- col 2: image -->
      <a href="${productUrl}" target="_blank" rel="noreferrer">
        <img class="thumb" src="${it.image}" alt="" />
      </a>

      <!-- ก้อนขวา (จะอยู่คอลัมน์ 1fr) -->
      <div style="min-width:0;">
        <a class="pTitle linkTitle" href="${productUrl}" target="_blank" rel="noreferrer">
          ${it.title}
        </a>
        <div class="pMeta">ราคา: ${it.price}</div>
        <div class="pMeta">ค่าคอม: ${it.commission}</div>
        <div class="pMeta">% คอม: ${it.commissionPercent}${it.commissionPercent !== "-" ? "%" : ""}</div>
        <div class="pMeta">คงเหลือ: ${it.stock}</div>
        <div class="pUrl">https://www.tiktok.com/view/product/${it.productid}</div>
      </div>
    `;
    results.appendChild(card);
  }
}

function updateToggleText() {
  const toggleBtn = document.getElementById("toggleSelectBtn");
  if (!toggleBtn) return;

  const all = document.querySelectorAll(".product-checkbox");
  const checked = document.querySelectorAll(".product-checkbox:checked");

  if (all.length === 0) {
    toggleBtn.textContent = "เลือกทั้งหมด";
    toggleBtn.disabled = true;   // ไม่มีผลลัพธ์ ปิดปุ่มได้
    return;
  }

  toggleBtn.disabled = false;
  toggleBtn.textContent = (checked.length === all.length) ? "ยกเลิกทั้งหมด" : "เลือกทั้งหมด";
}

function toggleSelectAll() {
  const boxes = [...document.querySelectorAll(".selectItem")];
  if (!boxes.length) return;

  // ถ้ามีตัวไหนยังไม่ถูกเลือก => เลือกทั้งหมด
  const shouldSelect = boxes.some(b => !b.checked);
  boxes.forEach(b => (b.checked = shouldSelect));

  updateToggleText();
}

function updateToggleText() {
  const btn = $("toggleSelectBtn");
  if (!btn) return;

  const boxes = [...document.querySelectorAll(".selectItem")];
  const checked = boxes.filter(b => b.checked).length;

  btn.textContent = (boxes.length && checked === boxes.length) ? "ยกเลิกเลือกทั้งหมด" : "เลือกทั้งหมด";
}

async function loadShowcase() {
  stopFlag = false;
  $("rawJson").textContent = "";
  $("results").innerHTML = "";
  $("status").classList.remove("bad");

  $("status").textContent = "กำลังดึงข้อมูล...";
  const resp = await chrome.runtime.sendMessage({ type: "FETCH_SHOWCASE_ALL" });

  if (!resp?.ok) {
    $("status").classList.add("bad");
    $("status").textContent = `ดึงไม่สำเร็จ: ${resp?.error || "unknown error"}`;
    if (resp?.raw) $("rawJson").textContent = JSON.stringify(resp.raw, null, 2);
    return;
  }

  $("status").textContent = `ดึงสำเร็จ ✅ ทั้งหมด ${resp.items.length} รายการ`;
  $("rawJson").textContent = JSON.stringify(resp.raw, null, 2);

  renderResults(resp.items.map(normalizeShowcaseProduct));
}

document.addEventListener("DOMContentLoaded", () => {
  // ปุ่มโหลด
  const loadBtn = document.getElementById("loadBtn");
  if (loadBtn) loadBtn.addEventListener("click", loadShowcase);

  // ปุ่มล้าง
  const clearBtn = document.getElementById("clearBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      const results = document.getElementById("results");
      if (results) results.innerHTML = "";

      updateToggleText();   // หรือ updateToggleButton(); ให้ตรงชื่อจริง
    });}

  // ✅ ปุ่ม Toggle เลือกทั้งหมด/ยกเลิกทั้งหมด
  const toggleBtn = document.getElementById("toggleSelectBtn");

  toggleBtn.addEventListener("click", () => {
    const allCheckboxes = document.querySelectorAll(".product-checkbox");

    // ✅ กันเคสไม่มี checkbox (0==0 จะทำให้ logic เพี้ยน)
    if (allCheckboxes.length === 0) {
      updateToggleText();
      return;
    }

    const checkedCheckboxes = document.querySelectorAll(".product-checkbox:checked");
    const isAllSelected = checkedCheckboxes.length === allCheckboxes.length;

    if (isAllSelected) {
      allCheckboxes.forEach(cb => cb.checked = false);
    } else {
      allCheckboxes.forEach(cb => cb.checked = true);
    }

    updateToggleText(); // ✅ sync ปุ่มทุกครั้ง
  });

  // ✅ ปุ่มลบสินค้าที่เลือก (Delete from Showcase)
  const deleteBtn = document.getElementById("deleteSelectedBtn");
  if (deleteBtn) deleteBtn.addEventListener("click", async () => {
    const checked = document.querySelectorAll(".product-checkbox:checked");
    if (!checked.length) return alert("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");

    const productIds = [...checked].map(cb => String(cb.value)).filter(Boolean);

    // payload ตามที่คุณกำหนด
    const payload = {
      product_info: productIds.map(id => ({
        product_id: id,
        source_from: 2
      }))
    };

    // confirm กันพลาด
    if (!confirm(`ยืนยันลบ ${productIds.length} รายการออกจาก Showcase?`)) return;

    try {
      deleteBtn.disabled = true;
      deleteBtn.textContent = "กำลังลบ...";

      const resp = await chrome.runtime.sendMessage({
        type: "DELETE_FROM_SHOWCASE",
        payload
      });

      if (resp && resp.ok === false) {
        throw new Error(resp?.error || "ลบไม่สำเร็จ");
      }

      alert(`ลบสำเร็จ ✅ (${productIds.length} รายการ)`);

      // ✅ ง่ายสุด: โหลด showcase ใหม่ให้รายการอัปเดต
      await loadShowcase();

    } catch (err) {
      console.error(err);
      alert(`ลบไม่สำเร็จ: ${err?.message || err}`);
    } finally {
      deleteBtn.disabled = false;
      deleteBtn.textContent = "ลบสินค้าที่เลือก";
    }
  });

  // ปุ่มคัดลอก
  const copyBtn = document.getElementById("copySelectedBtn");
  if (copyBtn) copyBtn.addEventListener("click", async () => {
    const checked = document.querySelectorAll(".product-checkbox:checked");
    if (!checked.length) return alert("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");

    const links = [...checked].map(cb => `https://www.tiktok.com/view/product/${cb.value}`);
    await navigator.clipboard.writeText(links.join("\n"));
    alert(`คัดลอกแล้ว ${links.length} ลิงก์ ✅`);
  });
});