(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const methodEl = $("#method");
  const urlEl = $("#url");
  const bodyEl = $("#body");
  const sendBtn = $("#sendBtn");
  const saveReqBtn = $("#saveReqBtn");
  const exportBtn = $("#exportBtn");
  const importBtn = $("#importBtn");
  const statusEl = $("#status");
  const resBodyEl = $("#responseBody");
  const resHeadersEl = $("#responseHeaders");
  const resMetaEl = $("#responseMeta");
  const errorBannerEl = $("#errorBanner");
  const historyListEl = $("#historyList");
  const timingEl = $("#timing");
  const sizeEl = $("#size");
  const multipartArea = $("#multipartArea");
  const fileArea = $("#fileArea");
  const binaryFileEl = $("#binaryFile");
  const binaryContentTypeEl = $("#binaryContentType");
  const collectionsListEl = $("#collectionsList");
  const requestsListEl = null; // removed, collections render inline
  const collectionNameEl = $("#collectionName");
  const createCollectionBtn = $("#createCollectionBtn");
  const requestPreviewEl = $("#requestPreviewBody");
  const envsListEl = $("#envsList");
  const envVarsListEl = $("#envVarsList");
  const envNameEl = $("#envName");
  const createEnvBtn = $("#createEnvBtn");
  const saveResponseBtn = $("#saveResponseBtn");
  const envIcon = $("#envIcon");
  const saveEnvBtn = $("#saveEnvBtn");
  const envSelect = $("#envSelect");
  const panels = {
    envs: $("#panel-envs"),
    history: null,
    collections: null,
  };
  let envsState = {};
  const overlay = $("#overlay");
  let lastCreatedEnv = "";
  let lastActiveEnv = "";
  let allHistory = [];
  let allCollections = {};
  // Remember which collections are expanded so UI doesn't collapse after updates
  const expandedCollections = new Set();
  const historySearchEl = $("#historySearch");
  const clearHistoryBtn = $("#clearHistoryBtn");

  // Tabs
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const name = tab.dataset.tab;
      $$(".tab-pane").forEach((p) => p.classList.remove("active"));
      $("#tab-" + name).classList.add("active");
    });
  });

  // Response tabs
  $$(".resp-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".resp-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const name = btn.dataset.rtab;
      $$(".resp-pane").forEach((p) => p.classList.remove("active"));
      $("#resp-pane-" + name).classList.add("active");
    });
  });

  // Auth tab behavior
  const authTypeEl = $("#authType");
  const authPanes = {
    none: null,
    bearer: $("#authBearer"),
    basic: $("#authBasic"),
    apikey: $("#authApiKey"),
  };
  function updateAuthPane() {
    if (!authTypeEl) return;
    const t = authTypeEl.value;
    Object.entries(authPanes).forEach(([k, pane]) => {
      if (!pane) return;
      pane.style.display = k === t ? "block" : "none";
    });
    regeneratePreview();
  }
  if (authTypeEl) authTypeEl.addEventListener("change", updateAuthPane);
  updateAuthPane();

  function getAuthAugmenters() {
    const t = authTypeEl ? authTypeEl.value : "none";
    const result = { headers: {}, query: {} };
    if (t === "bearer") {
      const token = $("#authBearerToken")?.value?.trim();
      if (token) result.headers["Authorization"] = `Bearer ${token}`;
    } else if (t === "basic") {
      const u = $("#authBasicUser")?.value || "";
      const p = $("#authBasicPass")?.value || "";
      const b64 = btoa(`${u}:${p}`);
      result.headers["Authorization"] = `Basic ${b64}`;
    } else if (t === "apikey") {
      const name = $("#authApiKeyName")?.value?.trim();
      const val = $("#authApiKeyValue")?.value ?? "";
      const loc = $("#authApiKeyIn")?.value || "header";
      if (name) {
        if (loc === "header") result.headers[name] = val;
        else result.query[name] = val;
      }
    }
    return result;
  }

  // Sidebar tabs
  const sTabs = $$(".s-tab");
  const sPanes = $$(".s-pane");
  function setSidebarTab(key) {
    sTabs.forEach((t) => t.classList.toggle("active", t.dataset.stab === key));
    sPanes.forEach((p) =>
      p.classList.toggle("active", p.id === `s-pane-${key}`)
    );
    $$(".sidebar-tools").forEach((el) =>
      el.classList.toggle("show", el.dataset.pane === key)
    );
  }
  if (sTabs.length) {
    sTabs.forEach((t) =>
      t.addEventListener("click", () => setSidebarTab(t.dataset.stab))
    );
    setSidebarTab("history");
  }

  // Dynamic key/value list helpers
  function makeKVRow(listEl) {
    const wrap = document.createElement("div");
    wrap.className = "row";
    const key = document.createElement("input");
    key.type = "text";
    key.placeholder = "Key";
    const val = document.createElement("input");
    val.type = "text";
    val.placeholder = "Value";
    // Actions container (for env vars, show Save + Delete icons)
    const actions = document.createElement("div");
    actions.className = "row-actions";
    if (listEl === envVarsListEl) {
      const saveBtn = document.createElement("button");
      saveBtn.className = "icon-xs primary";
      saveBtn.title = "Save";
      saveBtn.textContent = "💾";
      saveBtn.addEventListener("click", () => {
        const active =
          (envSelect && envSelect.value) || envVarsListEl.dataset.activeEnv;
        if (!active) return;
        const vars = collectKV(envVarsListEl);
        vscode.postMessage({
          type: "updateEnv",
          payload: { name: active, vars },
        });
        envsState[active] = vars;
        lastActiveEnv = active;
        refreshVarSuggestions();
      });
      const del = document.createElement("button");
      del.className = "icon-xs danger";
      del.title = "Remove";
      del.textContent = "🗑️";
      del.addEventListener("click", () => wrap.remove());
      actions.appendChild(saveBtn);
      actions.appendChild(del);
    } else {
      const del = document.createElement("button");
      del.textContent = "Remove";
      del.addEventListener("click", () => wrap.remove());
      actions.appendChild(del);
    }
    wrap.appendChild(key);
    wrap.appendChild(val);
    wrap.appendChild(actions);
    // Keep Save button (if present) as the last child inside envVarsList
    listEl.appendChild(wrap);
  }

  makeKVRow($("#paramsList"));
  makeKVRow($("#headersList"));
  makeKVRow(multipartArea);
  makeKVRow(envVarsListEl);

  $$('[data-add="params"]').forEach((btn) =>
    btn.addEventListener("click", () => makeKVRow($("#paramsList")))
  );
  $$('[data-add="headers"]').forEach((btn) =>
    btn.addEventListener("click", () => makeKVRow($("#headersList")))
  );

  function collectKV(listEl) {
    const rows = Array.from(listEl.children);
    const obj = {};
    for (const r of rows) {
      const [k, v] = r.querySelectorAll("input");
      if (k.value) obj[k.value] = v.value;
    }
    return obj;
  }

  function buildUrlWithParams(url, params) {
    const u = new URL(url);
    Object.entries(params).forEach(([k, v]) => {
      u.searchParams.append(k, v);
    });
    return u.toString();
  }

  function pretty(text) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }

  function setStatus(ok, status, statusText) {
    statusEl.textContent = `${status} ${statusText || ""}`.trim();
    statusEl.classList.toggle("ok", ok);
    statusEl.classList.toggle("err", !ok);
  }

  window.addEventListener("message", (evt) => {
    const { type, payload } = evt.data;
    if (type === "response") {
      const {
        id,
        ok,
        status,
        statusText,
        headers,
        body,
        binary,
        contentType,
        durationMs,
        size,
      } = payload;
      setStatus(ok, status, statusText);
      // Show response section on first response
      document.querySelector("section.response").classList.remove("hidden");
      // Toggle error banner
      if (!ok || status === 0) {
        if (errorBannerEl) {
          errorBannerEl.textContent =
            status === 0
              ? statusText || "Network error or server unreachable"
              : statusText || "Request failed";
          errorBannerEl.classList.remove("hidden");
        }
      } else if (errorBannerEl) {
        errorBannerEl.classList.add("hidden");
        errorBannerEl.textContent = "";
      }
      if (binary) {
        // For images, show a preview; else show base64 hint
        const isImg = (contentType || "").startsWith("image/");
        if (isImg) {
          const img = new Image();
          img.src = `data:${contentType};base64,${binary}`;
          resBodyEl.innerHTML = "";
          resBodyEl.appendChild(img);
        } else {
          resBodyEl.textContent =
            "[binary data] base64 length=" + binary.length;
        }
      } else {
        resBodyEl.textContent = pretty(body);
      }
      resHeadersEl.textContent = headers
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n");
      resMetaEl.textContent = new Date().toLocaleTimeString();
      timingEl.textContent = `${durationMs} ms`;
      sizeEl.textContent = `${size} B`;
      sendBtn.disabled = false;
      sendBtn.textContent = "Send";
    } else if (type === "history") {
      allHistory = payload || [];
      renderHistory(allHistory);
    } else if (type === "collections") {
      allCollections = payload || {};
      renderCollections(allCollections);
    } else if (type === "envs") {
      envsState = payload || {};
      renderEnvs(envsState);
      populateEnvSelect(envsState);
      const current =
        (envSelect && envSelect.value) ||
        lastActiveEnv ||
        Object.keys(envsState)[0] ||
        "";
      if (current) {
        if (envSelect) envSelect.value = current;
        loadVarsForEnv(current);
      } else {
        envVarsListEl.innerHTML = "";
        envVarsListEl.dataset.activeEnv = "";
      }
      refreshVarSuggestions();
    } else if (type === "sidebarAction") {
      const act = payload && payload.action;
      if (act === "new") {
        // Clear form and focus URL
        $('[data-tab="params"]').click();
        methodEl.value = "GET";
        urlEl.value = "";
        setKVList($("#headersList"), {});
        setKVList($("#paramsList"), {});
        bodyEl.value = "";
        const el = document.querySelector(
          'input[name="bodyType"][value="json"]'
        );
        if (el) el.checked = true;
        regeneratePreview();
        urlEl.focus();
      } else if (act === "open-history" && payload && payload.id) {
        // Find by id from loaded allHistory; if not present, request history and then find
        const pick = () => allHistory.find((h) => h.id === payload.id);
        let item = pick();
        if (item) {
          loadFullRequestFromHistory(item);
        } else {
          // ask for history and try once more
          const once = (ev) => {
            if (ev.data && ev.data.type === "history") {
              window.removeEventListener("message", once);
              const found = (ev.data.payload || []).find(
                (h) => h.id === payload.id
              );
              if (found) loadFullRequestFromHistory(found);
            }
          };
          window.addEventListener("message", once);
          vscode.postMessage({ type: "getHistory" });
        }
      } else if (act === "open-collection" && payload) {
        const { collection, index } = payload;
        if (collection != null && index != null) {
          // Ask extension for collections to ensure we have latest
          const once = (ev) => {
            if (ev.data && ev.data.type === "collections") {
              window.removeEventListener("message", once);
              const cols = ev.data.payload || {};
              const arr = cols[collection] || [];
              const req = arr[index];
              if (req) loadRequest(req);
            }
          };
          window.addEventListener("message", once);
          vscode.postMessage({ type: "getCollections" });
        }
      } else if (act === "settings") {
        // Open environments panel overlay
        const overlay = $("#overlay");
        const panel = $("#panel-envs");
        overlay.classList.remove("hidden");
        panel.classList.remove("hidden");
      }
    }
  });

  // Body type switching
  $$('input[name="bodyType"]').forEach((r) => {
    r.addEventListener("change", () => {
      const type = document.querySelector(
        'input[name="bodyType"]:checked'
      ).value;
      bodyEl.style.display =
        type === "json" || type === "text" || type === "form"
          ? "block"
          : "none";
      multipartArea.style.display = type === "multipart" ? "grid" : "none";
      document.querySelector('[data-add="multipart"]').style.display =
        type === "multipart" ? "inline-block" : "none";
      fileArea.style.display = type === "file" ? "block" : "none";
      regeneratePreview();
    });
  });

  function getBody() {
    const type = document.querySelector('input[name="bodyType"]:checked').value;
    if (type === "json") {
      if (!bodyEl.value.trim()) return "";
      try {
        return JSON.stringify(JSON.parse(bodyEl.value));
      } catch {
        return bodyEl.value;
      }
    }
    if (type === "form") {
      const params = collectKV($("#paramsList"));
      const usp = new URLSearchParams(params);
      return usp.toString();
    }
    if (type === "multipart") {
      const form = new FormData();
      const pairs = collectKV(multipartArea);
      for (const [k, v] of Object.entries(pairs)) form.append(k, v);
      return form;
    }
    if (type === "file") {
      return binaryFileEl.files && binaryFileEl.files[0]
        ? binaryFileEl.files[0]
        : "";
    }
    return bodyEl.value;
  }

  // Replace variables in URL/headers/body before sending
  function getActiveEnvName() {
    return (
      (envSelect && envSelect.value) || envVarsListEl.dataset.activeEnv || ""
    );
  }
  function getActiveEnvVars() {
    const name = getActiveEnvName();
    const base = name && envsState[name] ? { ...envsState[name] } : {};
    // Merge any unsaved edits from the visible list (if present)
    Array.from(envVarsListEl.children).forEach((r) => {
      const [k, v] = r.querySelectorAll("input");
      if (k && k.value) base[k.value] = v ? v.value : "";
    });
    return base;
  }
  function applyEnvVars(str) {
    if (str == null) return str;
    const vars = getActiveEnvVars();
    const lower = {};
    Object.keys(vars).forEach((k) => (lower[k.toLowerCase()] = vars[k]));
    return String(str).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, raw) => {
      const key = String(raw).trim();
      if (Object.prototype.hasOwnProperty.call(vars, key)) return vars[key];
      const lk = key.toLowerCase();
      return Object.prototype.hasOwnProperty.call(lower, lk)
        ? lower[lk]
        : `{{${key}}}`;
    });
  }

  function serializeDetails() {
    const params = collectKV($("#paramsList"));
    const headers = collectKV($("#headersList"));
    const bodyType = document.querySelector(
      'input[name="bodyType"]:checked'
    ).value;
    const auth = {
      type: $("#authType")?.value || "none",
      bearer: $("#authBearerToken")?.value || "",
      basic: {
        user: $("#authBasicUser")?.value || "",
        pass: $("#authBasicPass")?.value || "",
      },
      apiKey: {
        name: $("#authApiKeyName")?.value || "",
        value: $("#authApiKeyValue")?.value || "",
        in: $("#authApiKeyIn")?.value || "header",
      },
    };
    // Name can be set via save popup, so not from main UI here
    return { params, headers, bodyType, body: bodyEl.value, auth };
  }

  sendBtn.addEventListener("click", () => {
    const id = Math.random().toString(36).slice(2);
    const method = methodEl.value;
    let url = applyEnvVars(urlEl.value);
    const params = collectKV($("#paramsList"));
    const auth = getAuthAugmenters();
    Object.assign(params, auth.query);
    if (Object.keys(params).length) {
      try {
        url = buildUrlWithParams(url, params);
      } catch {}
    }
    // Abort early if variables remain unresolved or URL is not absolute
    if (/\{\{/.test(url)) {
      setStatus(false, 0, "Unresolved variables in URL");
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setStatus(false, 0, "URL must start with http:// or https://");
      return;
    }
    const headers = Object.fromEntries(
      Object.entries(collectKV($("#headersList"))).map(([k, v]) => [
        k,
        applyEnvVars(v),
      ])
    );
    Object.assign(headers, auth.headers);
    const bodyType = document.querySelector(
      'input[name="bodyType"]:checked'
    ).value;
    let body = getBody();
    if (typeof body === "string") {
      body = applyEnvVars(body);
    }
    if (bodyType === "json" && body) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
    }
    if (bodyType === "form" && body) {
      headers["Content-Type"] =
        headers["Content-Type"] || "application/x-www-form-urlencoded";
    }
    if (bodyType === "file" && body) {
      headers["Content-Type"] =
        headers["Content-Type"] ||
        binaryContentTypeEl.value ||
        "application/octet-stream";
    }
    if (bodyType === "multipart") {
      // Let the browser set the boundary; do not set Content-Type explicitly
      delete headers["Content-Type"];
    }

    sendBtn.disabled = true;
    sendBtn.textContent = "Sending…";
    setStatus(false, "—", "");
    resBodyEl.textContent = "";
    resHeadersEl.textContent = "";
    resMetaEl.textContent = "";
    if (errorBannerEl) {
      errorBannerEl.classList.add("hidden");
      errorBannerEl.textContent = "";
    }

    const details = serializeDetails();
    vscode.postMessage({
      type: "request",
      payload: { id, method, url, headers, body, details },
    });
  });

  // Request preview generator
  function computeComputedHeaders(baseHeaders) {
    const bodyType = document.querySelector(
      'input[name="bodyType"]:checked'
    ).value;
    const headers = { ...baseHeaders };
    if (bodyType === "json" && bodyEl.value)
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
    if (bodyType === "form" && bodyEl.value)
      headers["Content-Type"] =
        headers["Content-Type"] || "application/x-www-form-urlencoded";
    if (bodyType === "file" && binaryFileEl.files && binaryFileEl.files[0])
      headers["Content-Type"] =
        headers["Content-Type"] ||
        binaryContentTypeEl.value ||
        "application/octet-stream";
    if (bodyType === "multipart") delete headers["Content-Type"]; // boundary handled by browser
    return headers;
  }

  function regeneratePreview() {
    if (!requestPreviewEl) return;
    const method = methodEl.value;
    const rawUrl = urlEl.value;
    const params = collectKV($("#paramsList"));
    const hdrs = collectKV($("#headersList"));
    const auth = getAuthAugmenters();
    // resolved url with env vars and query/auth params
    let resolvedUrl = applyEnvVars(rawUrl);
    const qp = { ...params, ...auth.query };
    if (Object.keys(qp).length && /^https?:\/\//i.test(resolvedUrl)) {
      try {
        resolvedUrl = buildUrlWithParams(resolvedUrl, qp);
      } catch {}
    }
    const preview = {
      method,
      url: resolvedUrl,
      query: qp,
      headers: computeComputedHeaders({ ...hdrs, ...auth.headers }),
    };
    requestPreviewEl.textContent = pretty(JSON.stringify(preview));
  }
  [methodEl, urlEl].forEach(
    (el) => el && el.addEventListener("input", regeneratePreview)
  );
  ["#paramsList", "#headersList"].forEach((sel) => {
    const el = $(sel);
    if (!el) return;
    new MutationObserver(regeneratePreview).observe(el, {
      childList: true,
      subtree: true,
    });
    el.addEventListener("input", regeneratePreview);
  });
  [
    "#authBearerToken",
    "#authBasicUser",
    "#authBasicPass",
    "#authApiKeyName",
    "#authApiKeyValue",
    "#authApiKeyIn",
  ].forEach((sel) => $(sel)?.addEventListener("input", regeneratePreview));
  regeneratePreview();
  // update preview also on env var changes and body changes
  if (envSelect) envSelect.addEventListener("change", regeneratePreview);
  [
    "#authBearerToken",
    "#authBasicUser",
    "#authBasicPass",
    "#authApiKeyName",
    "#authApiKeyValue",
    "#authApiKeyIn",
  ].forEach((sel) => $(sel)?.addEventListener("change", regeneratePreview));
  bodyEl?.addEventListener("input", regeneratePreview);

  function closeAllMenus() {
    $$(".menu.show").forEach((m) => m.classList.remove("show"));
  }

  // Show a kebab menu as a floating, fixed-position dropdown so it's not clipped by scroll containers
  function showFloatingMenu(menuEl, anchorBtn) {
    // Find scrollable ancestors to update position while scrolling
    const getScrollableAncestors = (el) => {
      const list = [];
      let cur = el && el.parentElement;
      while (cur) {
        try {
          const cs = getComputedStyle(cur);
          const canScroll = /(auto|scroll)/.test(cs.overflowY || cs.overflow);
          if (canScroll || cur.scrollHeight > cur.clientHeight) list.push(cur);
        } catch {}
        cur = cur.parentElement;
      }
      list.push(window);
      return list;
    };
    // Remember original parent to restore on close
    const originalParent = menuEl.parentElement;
    const listeners = [];
    const cleanup = () => {
      menuEl.classList.remove("show");
      menuEl.style.position = "";
      menuEl.style.left = "";
      menuEl.style.top = "";
      menuEl.style.visibility = "";
      if (originalParent && menuEl.parentElement !== originalParent) {
        originalParent.appendChild(menuEl);
      }
      listeners.forEach((rec) => {
        try {
          rec.target.removeEventListener(rec.type, rec.fn, rec.opts);
        } catch {}
      });
    };
    closeAllMenus();
    // Prepare for measurement
    menuEl.classList.add("show");
    menuEl.style.position = "fixed";
    menuEl.style.visibility = "hidden";
    // Move to body so ancestors' overflow doesn't clip it
    if (menuEl.parentElement !== document.body) {
      document.body.appendChild(menuEl);
    }
    const computeAndPlace = () => {
      const rect = anchorBtn.getBoundingClientRect();
      const mw = menuEl.offsetWidth || 160; // fallback to min-width
      // Prefer aligning right edges; clamp within viewport
      let left = Math.min(
        window.innerWidth - mw - 8,
        Math.max(8, rect.right - mw)
      );
      const top = rect.bottom + 6; // always below the 3-dot
      menuEl.style.left = `${left}px`;
      menuEl.style.top = `${top}px`;
    };
    computeAndPlace();
    menuEl.style.visibility = "visible";
    // Close on outside click or Escape
    const onDocClick = (ev) => {
      if (!menuEl.contains(ev.target)) {
        cleanup();
        document.removeEventListener("click", onDocClick, true);
        document.removeEventListener("keydown", onKey, true);
      }
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        cleanup();
        document.removeEventListener("click", onDocClick, true);
        document.removeEventListener("keydown", onKey, true);
      }
    };
    const onMenuClick = () => {
      // allow inner handlers to run first
      setTimeout(() => {
        cleanup();
        document.removeEventListener("click", onDocClick, true);
        document.removeEventListener("keydown", onKey, true);
        menuEl.removeEventListener("click", onMenuClick, true);
      }, 0);
    };
    setTimeout(() => {
      document.addEventListener("click", onDocClick, true);
      document.addEventListener("keydown", onKey, true);
      menuEl.addEventListener("click", onMenuClick, true);
      const scrollables = getScrollableAncestors(anchorBtn);
      const onScroll = () => computeAndPlace();
      scrollables.forEach((t) => {
        t.addEventListener("scroll", onScroll, { passive: true });
        listeners.push({
          target: t,
          type: "scroll",
          fn: onScroll,
          opts: { passive: true },
        });
      });
      const onResize = () => computeAndPlace();
      window.addEventListener("resize", onResize);
      listeners.push({ target: window, type: "resize", fn: onResize });
    }, 0);
  }

  // Simple confirm modal (sandbox safe)
  function showConfirm(message, onYes) {
    let modal = $("#confirmModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "confirmModal";
      modal.className = "popup";
      modal.style.width = "360px";
      modal.innerHTML = `
        <div class="muted" id="confirmText" style="margin-bottom:8px"></div>
        <div class="actions">
          <button id="confirmNo">Cancel</button>
          <button id="confirmYes" class="primary">Yes</button>
        </div>`;
      document.body.appendChild(modal);
    }
    $("#confirmText", modal).textContent = message;
    const rect = { left: window.innerWidth / 2 - 180, bottom: 120 };
    modal.style.left = rect.left + "px";
    modal.style.top = rect.bottom + "px";
    const cleanup = () => modal.remove();
    $("#confirmNo", modal).onclick = cleanup;
    $("#confirmYes", modal).onclick = () => {
      try {
        onYes && onYes();
      } finally {
        cleanup();
      }
    };
  }

  function renderHistory(items) {
    historyListEl.innerHTML = "";
    for (const it of items) {
      const row = document.createElement("div");
      row.className = "history-row";
      row.innerHTML = `
        <span class="method">${it.method}</span>
        <span class="url">${
          it.name ? `<span class=\"chip tag\">${it.name}</span> ` : ""
        }${it.url}</span>
        <span class="actions">
          <span class="status ${it.ok ? "ok" : "err"}">${it.status || "—"} · ${
        it.durationMs || "—"
      }ms</span>
          <button class="kebab-btn" title="More">⋯</button>
          <div class="menu">
            <div class="item" data-act="replay">Run</div>
            <div class="item" data-act="save">Save</div>
            <div class="item" data-act="rename">Rename</div>
            <div class="item" data-act="del">Delete</div>
          </div>
        </span>`;

      // Inline rename by clicking the name chip (like collections)
      const chip = row.querySelector(".chip.tag");
      if (chip) {
        chip.style.cursor = "text";
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          const input = document.createElement("input");
          input.type = "text";
          input.value = it.name || "";
          input.style.width = Math.max(80, chip.textContent.length * 8) + "px";
          let committed = false;
          const commit = () => {
            if (committed) return; // avoid double commit from blur+enter
            committed = true;
            const newName = input.value.trim();
            chip.textContent = newName || "";
            if (newName !== (it.name || "")) {
              vscode.postMessage({
                type: "renameHistoryRequest",
                payload: { id: it.id, name: newName },
              });
            }
            if (input.parentNode) input.replaceWith(chip);
          };
          input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") commit();
            if (ev.key === "Escape") {
              committed = true;
              if (input.parentNode) input.replaceWith(chip);
            }
          });
          input.addEventListener("blur", commit);
          chip.replaceWith(input);
          input.focus();
        });
      }
      // row click loads
      row.addEventListener("click", (e) => {
        if (e.target.closest(".kebab-btn") || e.target.closest(".menu")) return;
        loadFullRequestFromHistory(it);
      });
      const kebab = row.querySelector(".kebab-btn");
      const menu = row.querySelector(".menu");
      kebab.addEventListener("click", (e) => {
        e.stopPropagation();
        showFloatingMenu(menu, kebab);
      });
      menu.addEventListener("click", (e) => {
        const item = e.target.closest(".item");
        if (!item) return;
        const act = item.dataset.act;
        if (act === "replay") {
          loadFullRequestFromHistory(it);
          sendBtn.click();
        } else if (act === "del") {
          vscode.postMessage({ type: "deleteHistory", payload: { id: it.id } });
        } else if (act === "save") {
          const req = {
            method: it.method,
            url: it.url,
            headers: it.details?.headers || {},
            params: it.details?.params || {},
            auth: it.details?.auth,
            bodyType: it.details?.bodyType,
            body: it.details?.body,
            name: it.name || it.details?.name,
          };
          openSavePopup(req, kebab);
        } else if (act === "rename") {
          const urlSpan = row.querySelector(".url");
          let chip = urlSpan.querySelector(".chip.tag");
          if (!chip) {
            chip = document.createElement("span");
            chip.className = "chip tag";
            chip.textContent = it.name || "";
            urlSpan.insertBefore(chip, urlSpan.firstChild);
            urlSpan.insertBefore(
              document.createTextNode(" "),
              chip.nextSibling
            );
          }
          const input = document.createElement("input");
          input.type = "text";
          input.value = it.name || "";
          input.style.width =
            Math.max(80, (chip.textContent || "").length * 8) + "px";
          let committed = false;
          const commit = () => {
            if (committed) return;
            committed = true;
            const newName = input.value.trim();
            chip.textContent = newName || "";
            vscode.postMessage({
              type: "renameHistoryRequest",
              payload: { id: it.id, name: newName },
            });
            if (input.parentNode) input.replaceWith(chip);
          };
          input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") commit();
            if (ev.key === "Escape") {
              committed = true;
              if (input.parentNode) input.replaceWith(chip);
            }
          });
          input.addEventListener("blur", commit);
          chip.replaceWith(input);
          input.focus();
        }
        menu.classList.remove("show");
      });
      historyListEl.appendChild(row);
    }
  }

  // History search/clear
  if (historySearchEl) {
    const applyFilter = () => {
      const q = historySearchEl.value.toLowerCase().trim();
      const filtered = !q
        ? allHistory
        : allHistory.filter(
            (h) =>
              (h.url || "").toLowerCase().includes(q) ||
              (h.method || "").toLowerCase().includes(q)
          );
      renderHistory(filtered);
    };
    historySearchEl.addEventListener("input", applyFilter);
  }
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      vscode.postMessage({ type: "clearHistory" });
    });
  }

  // Request initial history
  vscode.postMessage({ type: "getHistory" });
  // Signal readiness so extension can deliver any pending sidebar action
  vscode.postMessage({ type: "appReady" });

  // Collections
  function renderCollections(collections) {
    // Capture currently expanded groups before re-render (robust against missed toggles)
    const prevExpanded = new Set(
      Array.from(collectionsListEl.querySelectorAll(".collection-item"))
        .map((h) => {
          const title = h.querySelector(".name")?.textContent || "";
          const expanded =
            h.nextElementSibling &&
            h.nextElementSibling.classList.contains("collection-children") &&
            h.nextElementSibling.dataset.expanded === "1";
          return expanded && title ? title : null;
        })
        .filter(Boolean)
    );
    // Merge with our remembered set
    const shouldExpand = new Set([...expandedCollections, ...prevExpanded]);

    collectionsListEl.innerHTML = "";
    // requestsList removed; children render inline under collection
    Object.entries(collections).forEach(([name, reqs]) => {
      const wrap = document.createElement("div");
      const header = document.createElement("div");
      header.className = "collection-item";
      header.innerHTML = `
        <span class="chev" aria-hidden="true">▸</span>
        <span class="name" title="Toggle">${name}</span>
        <span class="actions">
          <button class="icon-xs" title="Rename" data-act="rename">✏️</button>
          <button class="icon-xs danger" title="Delete" data-act="delete">🗑️</button>
        </span>`;
      const children = document.createElement("div");
      children.className = "collection-children";
      wrap.appendChild(header);
      wrap.appendChild(children);

      // pointer cursor for header/name
      header.style.cursor = "pointer";
      header.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (btn) {
          const act = btn.dataset.act;
          if (act === "rename") {
            const nameSpan = header.querySelector(".name");
            const current = nameSpan.textContent;
            const input = document.createElement("input");
            input.type = "text";
            input.value = current;
            input.style.width = "100%";
            const commit = () => {
              const newName = input.value.trim();
              nameSpan.textContent = newName || current;
              input.replaceWith(nameSpan);
              if (newName && newName !== name) {
                vscode.postMessage({
                  type: "renameCollection",
                  payload: { from: name, to: newName },
                });
                // keep expanded after rename by transferring state
                expandedCollections.delete(name);
                expandedCollections.add(newName);
              }
            };
            input.addEventListener("keydown", (ev) => {
              if (ev.key === "Enter") commit();
              if (ev.key === "Escape") {
                input.replaceWith(nameSpan);
              }
            });
            input.addEventListener("blur", commit);
            nameSpan.replaceWith(input);
            input.focus();
            return;
          }
          if (act === "delete") {
            showConfirm(`Delete collection "${name}"?`, () =>
              vscode.postMessage({
                type: "deleteCollection",
                payload: { name },
              })
            );
            return;
          }
        }
        // toggle expansion
        const shown = children.dataset.expanded === "1";
        if (shown) {
          children.innerHTML = "";
          children.dataset.expanded = "0";
          header.querySelector(".chev").textContent = "▸";
          expandedCollections.delete(name);
        } else {
          renderCollectionRequests(name, reqs, children);
          children.dataset.expanded = "1";
          header.querySelector(".chev").textContent = "▾";
          expandedCollections.add(name);
        }
      });
      collectionsListEl.appendChild(wrap);

      // Restore expanded state if previously expanded
      if (shouldExpand.has(name)) {
        renderCollectionRequests(name, reqs, children);
        children.dataset.expanded = "1";
        header.querySelector(".chev").textContent = "▾";
      } else {
        children.dataset.expanded = "0";
        header.querySelector(".chev").textContent = "▸";
      }
    });

    // Sync back our remembered set to the union we just used
    expandedCollections.clear();
    shouldExpand.forEach((n) => expandedCollections.add(n));
  }

  function renderCollectionRequests(name, reqs, containerEl) {
    const el = containerEl || requestsListEl;
    if (!containerEl) el.innerHTML = "";
    reqs.forEach((r, idx) => {
      const row = document.createElement("div");
      row.className = "history-row"; // reuse card design
      row.innerHTML = `
        <span class="method">${r.method}</span>
        <span class="url">${
          r.name ? `<span class=\"chip tag name-chip\">${r.name}</span> ` : ""
        }${r.url}</span>
        <span class="actions">
          <button class="kebab-btn" title="More">⋯</button>
          <div class="menu">
            <div class="item" data-act="load">Load</div>
            <div class="item" data-act="run">Run</div>
            <div class="item" data-act="rename">Rename</div>
            <div class="item" data-act="edit">Edit URL</div>
            <div class="item" data-act="del">Delete</div>
          </div>
        </span>`;
      // Inline rename by clicking the name chip
      const chip = row.querySelector(".name-chip");
      if (chip) {
        chip.style.cursor = "text";
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          const input = document.createElement("input");
          input.type = "text";
          input.value = r.name || "";
          input.style.width = Math.max(80, chip.textContent.length * 8) + "px";
          const commit = () => {
            const newName = input.value.trim();
            chip.textContent = newName || "";
            if (newName !== (r.name || "")) {
              vscode.postMessage({
                type: "renameSavedRequest",
                payload: { collection: name, index: idx, name: newName },
              });
            }
            input.replaceWith(chip);
          };
          input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") commit();
            if (ev.key === "Escape") input.replaceWith(chip);
          });
          input.addEventListener("blur", commit);
          chip.replaceWith(input);
          input.focus();
        });
      }
      row.addEventListener("click", (e) => {
        if (e.target.closest(".kebab-btn") || e.target.closest(".menu")) return;
        loadRequest(r);
      });
      const kebab = row.querySelector(".kebab-btn");
      const menu = row.querySelector(".menu");
      kebab.addEventListener("click", (e) => {
        e.stopPropagation();
        showFloatingMenu(menu, kebab);
      });
      menu.addEventListener("click", (e) => {
        const item = e.target.closest(".item");
        if (!item) return;
        const act = item.dataset.act;
        if (act === "load") loadRequest(r);
        if (act === "run") {
          loadRequest(r);
          sendBtn.click();
        }
        if (act === "del") {
          vscode.postMessage({
            type: "deleteSavedRequest",
            payload: { collection: name, index: idx },
          });
        }
        if (act === "rename") {
          const urlSpan = row.querySelector(".url");
          let chip = urlSpan.querySelector(".name-chip");
          if (!chip) {
            chip = document.createElement("span");
            chip.className = "chip tag name-chip";
            chip.textContent = r.name || "";
            urlSpan.insertBefore(chip, urlSpan.firstChild);
            urlSpan.insertBefore(
              document.createTextNode(" "),
              chip.nextSibling
            );
          }
          const input = document.createElement("input");
          input.type = "text";
          input.value = r.name || "";
          input.style.width =
            Math.max(80, (chip.textContent || "").length * 8) + "px";
          let committed = false;
          const commit = () => {
            if (committed) return;
            committed = true;
            const newName = input.value.trim();
            if (newName) {
              chip.textContent = newName;
              // make chip clickable for future inline edits
              chip.style.cursor = "text";
              chip.onclick = (ev) => {
                ev.stopPropagation();
                // trigger the same rename path again
                const btn = row.querySelector(".kebab-btn");
                btn && btn.click();
                const renameItem = menu.querySelector('[data-act="rename"]');
                renameItem && renameItem.click();
              };
            } else {
              // remove chip if name cleared
              chip.remove();
            }
            vscode.postMessage({
              type: "renameSavedRequest",
              payload: { collection: name, index: idx, name: newName },
            });
            if (input.parentNode) input.replaceWith(chip);
          };
          input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") commit();
            if (ev.key === "Escape") {
              committed = true;
              if (input.parentNode) input.replaceWith(chip);
            }
          });
          input.addEventListener("blur", commit);
          chip.replaceWith(input);
          input.focus();
        }
        if (act === "edit") {
          const updated = prompt("Edit URL:", r.url);
          if (updated != null) {
            const req = { ...r, url: updated };
            vscode.postMessage({
              type: "updateSavedRequest",
              payload: { collection: name, index: idx, request: req },
            });
          }
        }
        menu.classList.remove("show");
      });
      el.appendChild(row);
    });
  }

  function applySavedAuth(auth) {
    if (!auth) return;
    $("#authType").value = auth.type || "none";
    if (auth.type === "bearer") $("#authBearerToken").value = auth.bearer || "";
    if (auth.type === "basic") {
      $("#authBasicUser").value = auth.basic?.user || "";
      $("#authBasicPass").value = auth.basic?.pass || "";
    }
    if (auth.type === "apikey") {
      $("#authApiKeyName").value = auth.apiKey?.name || "";
      $("#authApiKeyValue").value = auth.apiKey?.value || "";
      $("#authApiKeyIn").value = auth.apiKey?.in || "header";
    }
    updateAuthPane();
  }

  function setKVList(listEl, obj) {
    listEl.innerHTML = "";
    Object.entries(obj || {}).forEach(([k, v]) => {
      const row = document.createElement("div");
      row.className = "row";
      row.innerHTML = `<input type="text" value="${k}"><input type="text" value="${v}"><button>Remove</button>`;
      row.querySelector("button").addEventListener("click", () => row.remove());
      listEl.appendChild(row);
    });
  }

  function loadRequest(r) {
    methodEl.value = r.method;
    urlEl.value = r.url;
    setKVList($("#headersList"), r.headers || {});
    setKVList($("#paramsList"), r.params || {});
    applySavedAuth(r.auth);
    if (r.bodyType) {
      const el = document.querySelector(
        `input[name="bodyType"][value="${r.bodyType}"]`
      );
      if (el) el.checked = true;
    }
    bodyEl.value = r.body || "";
    document.querySelector('[data-tab="params"]').click();
    regeneratePreview();
  }

  function loadFullRequestFromHistory(h) {
    const r = {
      method: h.method,
      url: h.url,
      headers: h.details?.headers || {},
      params: h.details?.params || {},
      auth: h.details?.auth || undefined,
      bodyType: h.details?.bodyType || "json",
      body: h.details?.body || "",
      name: h.name || h.details?.name || "",
    };
    loadRequest(r);
  }

  createCollectionBtn.addEventListener("click", () => {
    const name = collectionNameEl.value.trim();
    if (!name) return;
    vscode.postMessage({ type: "createCollection", payload: { name } });
    collectionNameEl.value = "";
  });

  function serializeCurrentRequest() {
    const method = methodEl.value;
    const url = urlEl.value;
    const headers = collectKV($("#headersList"));
    const params = collectKV($("#paramsList"));
    const details = serializeDetails();
    return {
      method,
      url,
      headers,
      params,
      auth: details.auth,
      bodyType: details.bodyType,
      body: details.body,
    };
  }

  vscode.postMessage({ type: "getCollections" });
  // Request environments on load
  vscode.postMessage({ type: "getEnvs" });

  // Environments
  function renderEnvs(envs) {
    envsListEl.innerHTML = "";
    Object.keys(envs).forEach((name) => {
      const row = document.createElement("div");
      row.className = "env-list-row";
      const selBtn = document.createElement("button");
      selBtn.textContent = name;
      selBtn.addEventListener("click", () => loadVarsForEnv(name));
      const delBtn = document.createElement("button");
      delBtn.className = "icon-xs danger";
      delBtn.title = `Delete environment ${name}`;
      delBtn.textContent = "🗑️";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        showConfirm(`Delete environment "${name}"?`, () => {
          // Clear active if deleting current
          if (envSelect && envSelect.value === name) envSelect.value = "";
          if (envVarsListEl.dataset.activeEnv === name) {
            envVarsListEl.innerHTML = "";
            envVarsListEl.dataset.activeEnv = "";
          }
          vscode.postMessage({ type: "deleteEnv", payload: { name } });
        });
      });
      row.appendChild(selBtn);
      row.appendChild(delBtn);
      envsListEl.appendChild(row);
    });
    const envsWrap = document.querySelector("#panel-envs .envs");
    if (envsWrap) {
      envsWrap.classList.toggle("single", Object.keys(envs).length === 0);
    }
    // set active style if one is selected
    if (lastActiveEnv) {
      Array.from(envsListEl.children).forEach((row) => {
        const b = row.querySelector("button");
        if (b) b.classList.toggle("active", b.textContent === lastActiveEnv);
      });
    }
  }

  function loadVarsForEnv(name) {
    lastActiveEnv = name;
    envVarsListEl.innerHTML = "";
    const vars = (envsState && envsState[name]) || {};
    Object.entries(vars).forEach(([k, v]) => {
      const row = document.createElement("div");
      row.className = "row";
      // Build inputs
      const keyInput = document.createElement("input");
      keyInput.type = "text";
      keyInput.value = k;
      const valInput = document.createElement("input");
      valInput.type = "text";
      valInput.value = v;
      const actions = document.createElement("div");
      actions.className = "row-actions";
      const saveBtn = document.createElement("button");
      saveBtn.className = "icon-xs primary";
      saveBtn.title = "Save";
      saveBtn.textContent = "💾";
      saveBtn.addEventListener("click", () => {
        const active =
          (envSelect && envSelect.value) || envVarsListEl.dataset.activeEnv;
        if (!active) return;
        // Update envs with current DOM values
        const vars = collectKV(envVarsListEl);
        vscode.postMessage({
          type: "updateEnv",
          payload: { name: active, vars },
        });
        envsState[active] = vars;
        lastActiveEnv = active;
        refreshVarSuggestions();
      });
      const delBtn = document.createElement("button");
      delBtn.className = "icon-xs danger";
      delBtn.title = "Remove";
      delBtn.textContent = "🗑️";
      delBtn.addEventListener("click", () => row.remove());
      actions.appendChild(saveBtn);
      actions.appendChild(delBtn);
      row.appendChild(keyInput);
      row.appendChild(valInput);
      row.appendChild(actions);
      envVarsListEl.appendChild(row);
    });
    envVarsListEl.dataset.activeEnv = name;
    if (envSelect) envSelect.value = name;
    Array.from(envsListEl.children).forEach((b) =>
      b.classList.toggle("active", b.textContent === name)
    );
    refreshVarSuggestions();
    // live preview update when editing env vars
    envVarsListEl.addEventListener("input", regeneratePreview, { once: true });
  }

  createEnvBtn.addEventListener("click", () => {
    const name = envNameEl.value.trim();
    if (!name) return;
    lastCreatedEnv = name;
    vscode.postMessage({ type: "createEnv", payload: { name } });
    envNameEl.value = "";
  });

  document
    .querySelector('[data-add="envVar"]')
    .addEventListener("click", () => makeKVRow(envVarsListEl));

  // Save environment variables for the currently active environment
  if (saveEnvBtn) {
    saveEnvBtn.addEventListener("click", () => {
      const active =
        (envSelect && envSelect.value) || envVarsListEl.dataset.activeEnv;
      if (!active) return;
      const vars = collectKV(envVarsListEl);
      vscode.postMessage({
        type: "updateEnv",
        payload: { name: active, vars },
      });
      // Optimistically update local state and refresh suggestions
      envsState[active] = vars;
      lastActiveEnv = active;
      refreshVarSuggestions();
    });
  }

  // Save to collection popup/dropdown
  function openSavePopup(request, anchorEl) {
    let popup = $("#savePopup");
    if (!popup) {
      popup = document.createElement("div");
      popup.id = "savePopup";
      popup.className = "popup";
      popup.innerHTML = `
        <div>
          <label class="muted">Save to</label>
          <select id="saveCollectionSelect"></select>
        </div>
        <div class="row" style="margin-top:6px">
          <input id="saveRequestName" type="text" placeholder="Request name (optional)" />
        </div>
        <div class="row" id="newCollectionRow" style="margin-top:6px;display:none">
          <input id="newCollectionName" type="text" placeholder="New collection name" />
        </div>
        <div class="actions">
          <button id="savePopupCancel">Cancel</button>
          <button id="savePopupOk" class="primary">Save</button>
        </div>`;
      document.body.appendChild(popup);
    }
    // position
    const rect = anchorEl.getBoundingClientRect();
    popup.style.left = Math.min(rect.left, window.innerWidth - 300) + "px";
    popup.style.top = rect.bottom + 6 + "px";
    // populate select
    const sel = popup.querySelector("#saveCollectionSelect");
    sel.innerHTML = "";
    const optNew = document.createElement("option");
    optNew.value = "__new__";
    optNew.textContent = "Create new collection";
    sel.appendChild(optNew);
    Object.keys(allCollections || {}).forEach((name) => {
      const o = document.createElement("option");
      o.value = name;
      o.textContent = name;
      sel.appendChild(o);
    });
    const nameInput = popup.querySelector("#newCollectionName");
    const nameRow = popup.querySelector("#newCollectionRow");
    nameInput.value = "";
    // Toggle new name row based on select
    const updateNameRow = () => {
      if (sel.value === "__new__") {
        nameRow.style.display = "flex";
        nameInput.focus();
      } else {
        nameRow.style.display = "none";
      }
    };
    sel.addEventListener("change", updateNameRow);
    updateNameRow();
    function close() {
      popup.remove();
    }
    popup.querySelector("#savePopupCancel").onclick = close;
    popup.querySelector("#savePopupOk").onclick = () => {
      const target =
        sel.value === "__new__" ? nameInput.value.trim() : sel.value;
      if (!target) return;
      const reqName = popup.querySelector("#saveRequestName").value.trim();
      const full = { ...request };
      if (reqName) full.name = reqName;
      vscode.postMessage({
        type: "saveRequest",
        payload: { collection: target, request: full },
      });
      close();
    };
    // clicking outside closes
    setTimeout(() => {
      const onDoc = (e) => {
        if (!popup.contains(e.target)) {
          document.removeEventListener("mousedown", onDoc);
          close();
        }
      };
      document.addEventListener("mousedown", onDoc);
    }, 0);
  }
  if (saveReqBtn) {
    saveReqBtn.addEventListener("click", (e) => {
      const request = serializeCurrentRequest();
      openSavePopup(request, saveReqBtn);
    });
  }

  // Side panels with overlay/animation
  function openPanel(key) {
    Object.values(panels).forEach((p) => {
      if (!p) return;
      p.classList.add("hidden");
      p.classList.remove("show");
    });
    overlay.classList.remove("hidden");
    overlay.classList.add("show");
    const p = panels[key];
    p.classList.remove("hidden");
    requestAnimationFrame(() => p.classList.add("show"));
  }
  function closePanel(key) {
    const p = panels[key];
    p.classList.remove("show");
    setTimeout(() => {
      p.classList.add("hidden");
    }, 150);
    overlay.classList.remove("show");
    setTimeout(() => overlay.classList.add("hidden"), 150);
  }
  envIcon.addEventListener("click", () => {
    openPanel("envs");
    const current =
      (envSelect && envSelect.value) ||
      lastActiveEnv ||
      Object.keys(envsState)[0] ||
      "";
    if (current) loadVarsForEnv(current);
  });
  $$(".sidepanel .close").forEach((btn) =>
    btn.addEventListener("click", () => closePanel(btn.dataset.close))
  );
  overlay.addEventListener("click", () => {
    ["envs"].forEach(closePanel);
  });

  function populateEnvSelect(envs) {
    if (!envSelect) return;
    const current = envSelect.value;
    envSelect.innerHTML = "";
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "—";
    envSelect.appendChild(none);
    Object.keys(envs).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      envSelect.appendChild(opt);
    });
    if (current && envs[current]) {
      envSelect.value = current;
    } else if (lastCreatedEnv && envs[lastCreatedEnv]) {
      envSelect.value = lastCreatedEnv;
      lastCreatedEnv = "";
      // trigger change to load variables list
      envSelect.dispatchEvent(new Event("change"));
    }
  }
  if (envSelect) {
    envSelect.addEventListener("change", () => {
      const name = envSelect.value;
      if (name) {
        loadVarsForEnv(name);
      } else {
        envVarsListEl.innerHTML = "";
        envVarsListEl.dataset.activeEnv = "";
        refreshVarSuggestions();
      }
    });
  }

  // Enhance headers key inputs with datalist suggestions
  function enhanceHeaderRows() {
    const list = $("#headersList");
    Array.from(list.children).forEach((row) => {
      const inputs = row.querySelectorAll('input[type="text"]');
      const keyInput = inputs[0];
      const valInput = inputs[1];
      if (keyInput && !keyInput.getAttribute("list"))
        keyInput.setAttribute("list", "headerKeySuggestions");
      if (valInput) valInput.classList.add("templated");
    });
    // refresh {{}} suggestions for any new templated inputs
    refreshVarSuggestions();
  }
  const observer = new MutationObserver(enhanceHeaderRows);
  observer.observe($("#headersList"), { childList: true });
  enhanceHeaderRows();

  // {{var}} autocomplete for templated inputs
  function refreshVarSuggestions() {
    const active =
      (envSelect && envSelect.value) || envVarsListEl.dataset.activeEnv;
    const vars = {};
    if (active && envsState[active]) Object.assign(vars, envsState[active]);
    const names = Object.keys(vars);
    const templatedInputs = $$(".templated");
    const handler = (input) => {
      const value = input.value;
      const pos = input.selectionStart || value.length;
      const upto = value.slice(0, pos);
      const open = upto.lastIndexOf("{{");
      const close = upto.lastIndexOf("}}");
      const inVar = open !== -1 && close < open;
      closeFloatingSuggest();
      if (!inVar) return;
      const prefix = upto.slice(open + 2);
      const options = names
        .filter((n) => n.toLowerCase().startsWith(prefix.toLowerCase()))
        .slice(0, 8);
      if (!options.length) return;
      showFloatingSuggest(input, options);
    };
    templatedInputs.forEach((input) => {
      input.addEventListener("input", () => handler(input));
      input.addEventListener("keyup", () => handler(input));
      input.addEventListener("click", () => handler(input));
      input.addEventListener("blur", () =>
        setTimeout(closeFloatingSuggest, 100)
      );
    });
  }

  let suggestEl;
  function showFloatingSuggest(input, options) {
    if (!suggestEl) {
      suggestEl = document.createElement("div");
      suggestEl.className = "suggest-box";
      document.body.appendChild(suggestEl);
    }
    suggestEl.innerHTML = options
      .map((o) => `<div class="item">${o}</div>`)
      .join("");
    const rect = input.getBoundingClientRect();
    suggestEl.style.left = rect.left + 10 + "px";
    suggestEl.style.top = rect.bottom + 4 + "px";
    suggestEl.style.position = "fixed";
    suggestEl.style.zIndex = 30;
    suggestEl.style.minWidth = rect.width * 0.5 + "px";
    suggestEl.classList.add("show");
    Array.from(suggestEl.children).forEach((child, idx) => {
      child.addEventListener("mousedown", (e) => {
        e.preventDefault();
        insertSelectedVar(input, child.textContent);
      });
    });
  }
  function closeFloatingSuggest() {
    if (suggestEl) suggestEl.classList.remove("show");
  }
  function insertSelectedVar(input, name) {
    const start = input.selectionStart;
    const value = input.value;
    const upto = value.slice(0, start);
    const open = upto.lastIndexOf("{{");
    const before = value.slice(0, open + 2);
    // replace the partial name up to caret with full
    const end = value.indexOf("}}", open);
    const after = end !== -1 ? value.slice(end) : "}}" + value.slice(start);
    input.value = before + name + after;
    closeFloatingSuggest();
    input.focus();
  }

  refreshVarSuggestions();

  // Export/Import
  exportBtn.addEventListener("click", () =>
    vscode.postMessage({ type: "exportAll" })
  );
  importBtn.addEventListener("click", () =>
    vscode.postMessage({ type: "importAll" })
  );

  // Save response
  saveResponseBtn.addEventListener("click", () => {
    const text = resBodyEl.textContent || "";
    const suggested = `response-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    let body = text.trim();
    try {
      body = JSON.stringify(JSON.parse(text), null, 2);
    } catch {}
    vscode.postMessage({
      type: "saveResponseToFile",
      payload: { body, suggestedFileName: suggested },
    });
  });
})();
