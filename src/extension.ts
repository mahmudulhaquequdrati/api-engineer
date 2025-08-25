import * as vscode from "vscode";
import { getWebviewContent } from "./webview";
import { getSidebarWebviewContent } from "./sidebar";
// Use Node 18+ global fetch (bundled with VS Code's extension host)

// Shared keys
const HISTORY_KEY = "apiTester.history";
const COLLECTIONS_KEY = "apiTester.collections";
const ENVS_KEY = "apiTester.envs";
let sidebarWebview: vscode.Webview | undefined;

function dedupeHistory(arr: any[]): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const h of arr || []) {
    const key = `${h.method} ${h.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(h);
  }
  return out;
}

function setupWebviewMessaging(
  context: vscode.ExtensionContext,
  webview: vscode.Webview
) {
  const post = (msg: any) => webview.postMessage(msg);
  const sendSidebar = (msg: any) => {
    try {
      sidebarWebview?.postMessage(msg);
    } catch {}
  };
  const getHistory = (): any[] => context.globalState.get(HISTORY_KEY, []);
  const pushHistory = (entry: any) => {
    const prev = getHistory();
    const filtered = prev.filter(
      (h) => !(h.method === entry.method && h.url === entry.url)
    );
    const list = [entry, ...filtered].slice(0, 30);
    context.globalState.update(HISTORY_KEY, list);
    post({ type: "history", payload: list });
    sendSidebar({ type: "history", payload: list });
  };

  return webview.onDidReceiveMessage(async (msg: any) => {
    if (msg.type === "request") {
      const { id, method, url, headers, body, details } = msg.payload as any;
      try {
        const startedAt = Date.now();
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30000);
        const res = await fetch(url, {
          method,
          headers: headers as any,
          body: ["GET", "HEAD"].includes(method.toUpperCase())
            ? undefined
            : body,
          signal: controller.signal,
        } as any);
        clearTimeout(timeout);
        const isText =
          (res.headers.get("content-type") || "").startsWith("text/") ||
          (res.headers.get("content-type") || "").includes("json");
        const buf = Buffer.from(await res.arrayBuffer());
        const text = isText ? buf.toString("utf8") : "";
        const durationMs = Date.now() - startedAt;
        const size = buf.byteLength;

        post({
          type: "response",
          payload: {
            id,
            ok: res.ok,
            status: res.status,
            statusText: res.statusText,
            headers: Array.from(res.headers.entries()),
            body: text,
            binary: isText ? undefined : buf.toString("base64"),
            contentType: res.headers.get("content-type") || "",
            durationMs,
            size,
          },
        });

        pushHistory({
          id,
          method,
          url,
          status: res.status,
          ok: res.ok,
          at: new Date().toISOString(),
          durationMs,
          details: details || undefined,
          name: details?.name || undefined,
        });
      } catch (err: any) {
        post({
          type: "response",
          payload: {
            id,
            ok: false,
            status: 0,
            statusText:
              err?.name === "AbortError"
                ? "Request timed out"
                : err?.message || "Network error or server unreachable",
            headers: [],
            body: "",
            durationMs: 0,
            size: 0,
          },
        });
      }
    } else if (msg.type === "appReady") {
      const pending = await context.workspaceState.get(
        "apiTester.pendingAction"
      );
      if (pending) {
        webview.postMessage({ type: "sidebarAction", payload: pending });
        await context.workspaceState.update(
          "apiTester.pendingAction",
          undefined
        );
      }
    } else if (msg.type === "getHistory") {
      const list = dedupeHistory(getHistory());
      post({ type: "history", payload: list });
      sendSidebar({ type: "history", payload: list });
    } else if (msg.type === "deleteHistory") {
      const { id } = msg.payload || {};
      const filtered = dedupeHistory(getHistory()).filter((h) => h.id !== id);
      await context.globalState.update(HISTORY_KEY, filtered);
      post({ type: "history", payload: filtered });
      sendSidebar({ type: "history", payload: filtered });
    } else if (msg.type === "clearHistory") {
      await context.globalState.update(HISTORY_KEY, []);
      post({ type: "history", payload: [] });
      sendSidebar({ type: "history", payload: [] });
    } else if (msg.type === "saveRequest") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      let { collection, request } = msg.payload || {};
      if (!collection) return;
      collection = String(collection).trim();
      if (!collection) return;
      collections[collection] = collections[collection] || [];
      collections[collection].unshift(request);
      context.globalState.update(COLLECTIONS_KEY, collections);
      post({ type: "collections", payload: collections });
      sendSidebar({ type: "collections", payload: collections });
    } else if (msg.type === "createCollection") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      let { name } = msg.payload || {};
      name = (name || "").trim();
      if (!name) return;
      collections[name] = collections[name] || [];
      context.globalState.update(COLLECTIONS_KEY, collections);
      post({ type: "collections", payload: collections });
      sendSidebar({ type: "collections", payload: collections });
    } else if (msg.type === "renameCollection") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      let { from, to } = msg.payload || {};
      from = (from || "").trim();
      to = (to || "").trim();
      if (from && to && from !== to && collections[from]) {
        const src = collections[from] || [];
        const dest = collections[to] || [];
        collections[to] = dest.length ? [...dest, ...src] : src;
        delete collections[from];
        context.globalState.update(COLLECTIONS_KEY, collections);
        post({ type: "collections", payload: collections });
        sendSidebar({ type: "collections", payload: collections });
      }
    } else if (msg.type === "deleteCollection") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      let { name } = msg.payload || {};
      name = (name || "").trim();
      if (name && collections[name]) {
        delete collections[name];
        context.globalState.update(COLLECTIONS_KEY, collections);
        post({ type: "collections", payload: collections });
        sendSidebar({ type: "collections", payload: collections });
      }
    } else if (msg.type === "renameSavedRequest") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      const { collection, index, name } = msg.payload || {};
      if (
        collection &&
        Array.isArray(collections[collection]) &&
        index >= 0 &&
        index < collections[collection].length
      ) {
        collections[collection][index] = {
          ...collections[collection][index],
          name,
        };
        context.globalState.update(COLLECTIONS_KEY, collections);
        post({ type: "collections", payload: collections });
        sendSidebar({ type: "collections", payload: collections });
      }
    } else if (msg.type === "renameHistoryRequest") {
      const list = dedupeHistory(getHistory());
      const { id, name } = msg.payload || {};
      const idx = list.findIndex((h) => h.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], name };
        await context.globalState.update(HISTORY_KEY, list);
        post({ type: "history", payload: list });
        sendSidebar({ type: "history", payload: list });
      }
    } else if (msg.type === "deleteSavedRequest") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      const { collection, index } = msg.payload || {};
      if (collection && Array.isArray(collections[collection])) {
        collections[collection].splice(index, 1);
        context.globalState.update(COLLECTIONS_KEY, collections);
        post({ type: "collections", payload: collections });
        sendSidebar({ type: "collections", payload: collections });
      }
    } else if (msg.type === "updateSavedRequest") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      const { collection, index, request } = msg.payload || {};
      if (
        collection &&
        Array.isArray(collections[collection]) &&
        index >= 0 &&
        index < collections[collection].length
      ) {
        collections[collection][index] = request;
        context.globalState.update(COLLECTIONS_KEY, collections);
        post({ type: "collections", payload: collections });
        sendSidebar({ type: "collections", payload: collections });
      }
    } else if (msg.type === "getCollections") {
      const collections = context.globalState.get(COLLECTIONS_KEY, {} as any);
      post({ type: "collections", payload: collections });
      sendSidebar({ type: "collections", payload: collections });
    } else if (msg.type === "createEnv") {
      const envs = context.globalState.get(ENVS_KEY, {} as any);
      const { name } = msg.payload;
      envs[name] = envs[name] || {};
      context.globalState.update(ENVS_KEY, envs);
      post({ type: "envs", payload: envs });
      sendSidebar({ type: "envs", payload: envs });
    } else if (msg.type === "updateEnv") {
      const envs = context.globalState.get(ENVS_KEY, {} as any);
      const { name, vars } = msg.payload;
      envs[name] = vars;
      context.globalState.update(ENVS_KEY, envs);
      post({ type: "envs", payload: envs });
      sendSidebar({ type: "envs", payload: envs });
    } else if (msg.type === "getEnvs") {
      const envs = context.globalState.get(ENVS_KEY, {} as any);
      post({ type: "envs", payload: envs });
      sendSidebar({ type: "envs", payload: envs });
    } else if (msg.type === "deleteEnv") {
      const envs = context.globalState.get(ENVS_KEY, {} as any);
      const { name } = msg.payload || {};
      if (name && Object.prototype.hasOwnProperty.call(envs, name)) {
        delete envs[name];
        await context.globalState.update(ENVS_KEY, envs);
        post({ type: "envs", payload: envs });
        sendSidebar({ type: "envs", payload: envs });
      }
    } else if (msg.type === "exportAll") {
      const data = {
        history: getHistory(),
        collections: context.globalState.get(COLLECTIONS_KEY, {} as any),
        envs: context.globalState.get(ENVS_KEY, {} as any),
      };
      const uri = await vscode.window.showSaveDialog({
        filters: { JSON: ["json"] },
        saveLabel: "Export API Engineer data",
      });
      if (uri) {
        await vscode.workspace.fs.writeFile(
          uri,
          Buffer.from(JSON.stringify(data, null, 2))
        );
        vscode.window.showInformationMessage("API Engineer data exported");
      }
    } else if (msg.type === "importAll") {
      const [uri] =
        (await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: { JSON: ["json"] },
          openLabel: "Import API Engineer data",
        })) || [];
      if (uri) {
        const bytes = await vscode.workspace.fs.readFile(uri);
        const data = JSON.parse(Buffer.from(bytes).toString("utf8"));
        await context.globalState.update(HISTORY_KEY, data.history || []);
        await context.globalState.update(
          COLLECTIONS_KEY,
          data.collections || {}
        );
        await context.globalState.update(ENVS_KEY, data.envs || {});
        const newHistory = dedupeHistory(getHistory());
        post({ type: "history", payload: newHistory });
        sendSidebar({ type: "history", payload: newHistory });
        const newCollections = context.globalState.get(
          COLLECTIONS_KEY,
          {} as any
        );
        post({
          type: "collections",
          payload: newCollections,
        });
        sendSidebar({ type: "collections", payload: newCollections });
        const newEnvs = context.globalState.get(ENVS_KEY, {} as any);
        post({
          type: "envs",
          payload: newEnvs,
        });
        sendSidebar({ type: "envs", payload: newEnvs });
        vscode.window.showInformationMessage("API Engineer data imported");
      }
    } else if (msg.type === "saveResponseToFile") {
      const { body, binaryBase64, contentType, suggestedFileName } =
        msg.payload as {
          body?: string;
          binaryBase64?: string;
          contentType?: string;
          suggestedFileName?: string;
        };
      let defaultUri: vscode.Uri | undefined = undefined;
      if (suggestedFileName) {
        const wf = vscode.workspace.workspaceFolders?.[0]?.uri;
        defaultUri = wf
          ? vscode.Uri.joinPath(wf, suggestedFileName)
          : vscode.Uri.file(suggestedFileName);
      }
      const uri = await vscode.window.showSaveDialog({
        saveLabel: "Save Response",
        filters: { JSON: ["json"] },
        defaultUri,
      });
      if (uri) {
        const data = binaryBase64
          ? Buffer.from(binaryBase64, "base64")
          : Buffer.from(body || "", "utf8");
        await vscode.workspace.fs.writeFile(uri, data);
        vscode.window.showInformationMessage("Response saved");
      }
    }
  });
}

class ApiTesterViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewId = "apiTester.view";
  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void | Thenable<void> {
    const { webview } = webviewView;
    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, "media"),
      ],
    };
    webview.html = getSidebarWebviewContent(this.context, webview);
    sidebarWebview = webview;
    const boot = () => {
      const history = this.context.globalState.get(HISTORY_KEY, [] as any[]);
      const collections = this.context.globalState.get(
        COLLECTIONS_KEY,
        {} as any
      );
      webview.postMessage({ type: "boot", payload: { history, collections } });
    };
    boot();
    const sub = webview.onDidReceiveMessage(async (msg: any) => {
      if (msg.type === "sidebarBoot") {
        boot();
        return;
      }
      if (msg.type === "openPanel") {
        // Store intent first so the newly opened panel can pick it up on appReady
        await this.context.workspaceState.update(
          "apiTester.pendingAction",
          msg.payload || {}
        );
        await vscode.commands.executeCommand("apiTester.open");
        return;
      }
    });
    this.context.subscriptions.push(sub);
    webviewView.onDidDispose(() => {
      if (sidebarWebview === webview) sidebarWebview = undefined;
    });
  }
}

export function activate(context: vscode.ExtensionContext) {
  // Register command to open as a panel (kept for convenience)
  let currentPanel: vscode.WebviewPanel | undefined;
  const disposable = vscode.commands.registerCommand("apiTester.open", () => {
    if (currentPanel) {
      try {
        currentPanel.reveal(vscode.ViewColumn.One, true);
        // Also process any pending sidebar action
        const p = context.workspaceState.get("apiTester.pendingAction");
        if (p) {
          currentPanel.webview.postMessage({
            type: "sidebarAction",
            payload: p,
          });
          context.workspaceState.update("apiTester.pendingAction", undefined);
        }
        return;
      } catch {
        // fallthrough to recreate
      }
    }
    const panel = vscode.window.createWebviewPanel(
      "apiTester",
      "API Engineer",
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, "media"),
        ],
      }
    );
    panel.webview.html = getWebviewContent(context, panel.webview);
    const sub = setupWebviewMessaging(context, panel.webview);
    context.subscriptions.push(sub);
    currentPanel = panel;
    panel.onDidDispose(() => {
      currentPanel = undefined;
    });

    // Pick up any pending action set by the sidebar
    const p = context.workspaceState.get("apiTester.pendingAction");
    if (p) {
      panel.webview.postMessage({ type: "sidebarAction", payload: p });
      context.workspaceState.update("apiTester.pendingAction", undefined);
    }
  });
  context.subscriptions.push(disposable);

  // Register the sidebar view provider
  const provider = new ApiTesterViewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      ApiTesterViewProvider.viewId,
      provider
    )
  );
}

export function deactivate() {}
