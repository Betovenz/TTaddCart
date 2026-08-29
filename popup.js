document.getElementById("openPage").addEventListener("click", async () => {
  const url = chrome.runtime.getURL("page.html");
  await chrome.tabs.create({ url });
  window.close();
});

document.getElementById("openShowcase").addEventListener("click", async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL("showcase.html") });
  window.close();
});