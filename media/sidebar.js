(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const historyEl = $("#sb-history");
  const historyEmptyEl = $("#sb-history-empty");
  const collectionsEl = $("#sb-collections");
  const collectionsEmptyEl = $("#sb-collections-empty");
  // No env UI in sidebar
  // Tabs
  function setTab(key) {
    $$(".sb-tab").forEach((t) =>
      t.classList.toggle("active", t.dataset.tab === key)
    );
    $$(".sb-pane").forEach((p) =>
      p.classList.toggle("active", p.dataset.pane === key)
    );
  }
  $$(".sb-tab").forEach((t) =>
    t.addEventListener("click", () => {
      const key = t.dataset.tab;
      setTab(key);
      if (key === "collections") {
        renderCollections(window.__apiTesterCollectionsCache || {});
      }
    })
  );

  function openPanel(payload) {
    // Ask extension to open/focus main panel and optionally pass an action
    vscode.postMessage({ type: "openPanel", payload });
  }

  // Top actions
  $("#sb-new")?.addEventListener("click", () => openPanel({ action: "new" }));
  // Settings removed

  // Receive boot data
  window.addEventListener("message", (evt) => {
    const { type, payload } = evt.data || {};
    if (type === "boot") {
      renderHistory(payload.history || []);
      window.__apiTesterCollectionsCache = payload.collections || {};
    } else if (type === "history") {
      renderHistory(payload || []);
    } else if (type === "collections") {
      window.__apiTesterCollectionsCache = payload || {};
      const activeTab = document.querySelector(".sb-tab.active")?.dataset.tab;
      if (activeTab === "collections") {
        renderCollections(window.__apiTesterCollectionsCache);
      }
    }
  });

  function renderHistory(items) {
    historyEl.innerHTML = "";
    if (!items.length) {
      historyEmptyEl.style.display = "block";
      return;
    }
    historyEmptyEl.style.display = "none";
    items.slice(0, 20).forEach((it) => {
      const row = document.createElement("div");
      row.className = "history-row";
      row.innerHTML = `<span class="method">${
        it.method
      }</span> <span class="url">${
        it.name ? `<span class=\"chip tag\">${it.name}</span> ` : ""
      }${it.url}</span>`;
      row.addEventListener("click", () =>
        openPanel({ action: "open-history", id: it.id })
      );
      historyEl.appendChild(row);
    });
  }

  function renderCollections(cols) {
    collectionsEl.innerHTML = "";
    const names = Object.keys(cols);
    if (!names.length) {
      collectionsEmptyEl.style.display = "block";
      return;
    }
    collectionsEmptyEl.style.display = "none";
    names.forEach((name) => {
      const header = document.createElement("div");
      header.className = "collection-item";
      header.innerHTML = `<span class="chev">▸</span> <span class="name">${name}</span>`;
      const children = document.createElement("div");
      children.className = "collection-children";
      children.style.display = "none";

      header.addEventListener("click", () => {
        const expanded = children.style.display === "block";
        children.style.display = expanded ? "none" : "block";
        header.querySelector(".chev").textContent = expanded ? "▸" : "▾";
        if (!expanded) {
          children.innerHTML = "";
          (cols[name] || []).slice(0, 30).forEach((r, idx) => {
            const row = document.createElement("div");
            row.className = "history-row";
            row.innerHTML = `<span class="method">${
              r.method
            }</span> <span class="url">${
              r.name ? `<span class=\"chip tag\">${r.name}</span> ` : ""
            }${r.url}</span>`;
            row.addEventListener("click", (e) => {
              e.stopPropagation();
              openPanel({
                action: "open-collection",
                collection: name,
                index: idx,
              });
            });
            children.appendChild(row);
          });
        }
      });

      collectionsEl.appendChild(header);
      collectionsEl.appendChild(children);
    });
  }

  // No env UI in sidebar

  // Ask extension for boot data
  vscode.postMessage({ type: "sidebarBoot" });
  // Default tab
  setTab("history");
})();
