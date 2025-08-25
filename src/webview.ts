import * as vscode from "vscode";

export function getWebviewContent(
  context: vscode.ExtensionContext,
  webview: vscode.Webview
): string {
  const nonce = getNonce();
  const cssUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "styles.css")
  );
  const jsUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "app.js")
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource};" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${cssUri}" rel="stylesheet" />
  <title>API Engineer</title>
</head>
<body>
  <div class="container">
    <header>
      <h1>API Engineer</h1>
      <div class="row" style="align-items:center;gap:8px">
        <label class="muted">Env</label>
        <select id="envSelect" style="max-width:200px"></select>
        <div class="icons">
          <button id="envIcon" class="icon-btn" title="Environments">⚙️</button>
          <button id="exportBtn" class="icon-btn" title="Export">Export</button>
          <button id="importBtn" class="icon-btn" title="Import">Import</button>
        </div>
      </div>
    </header>

    <div class="app-grid">
      <aside class="sidebar">
        <div class="sidebar-tabs">
          <button class="s-tab active" data-stab="history">History</button>
          <button class="s-tab" data-stab="collections">Collections</button>
        </div>
        <div class="sidebar-tools" data-pane="history">
          <input id="historySearch" type="text" placeholder="Search requests (url, method)" />
          <button id="clearHistoryBtn" title="Clear history">Clear</button>
        </div>
        <div class="sidebar-content">
          <div id="s-pane-history" class="s-pane active">
            <div id="historyList" class="history"></div>
          </div>
          <div id="s-pane-collections" class="s-pane">
            <div class="row" style="gap:8px;align-items:center;margin-bottom:8px">
              <input id="collectionName" type="text" placeholder="Collection name" />
              <button id="createCollectionBtn">Create</button>
            </div>
            <div class="collections">
              <div class="list" id="collectionsList"></div>
            </div>
          </div>
        </div>
      </aside>

      <main class="main">
        <section class="request">
  <div class="row request-row">
        <select id="method">
          <option>GET</option>
          <option>POST</option>
          <option>PUT</option>
          <option>PATCH</option>
          <option>DELETE</option>
          <option>HEAD</option>
          <option>OPTIONS</option>
        </select>
  <input id="url" class="url templated" type="text" placeholder="https://api.example.com/resource" />
  <button id="saveReqBtn">Save</button>
  <button id="sendBtn" class="primary">Send</button>
      </div>

      <div class="tabs">
        <button class="tab active" data-tab="params">Params</button>
        <button class="tab" data-tab="auth">Auth</button>
        <button class="tab" data-tab="headers">Headers</button>
        <button class="tab" data-tab="body">Body</button>
      </div>

      <div class="tab-content">
        <div id="tab-params" class="tab-pane active">
          <div class="kv-list" id="paramsList"></div>
          <button class="link" data-add="params">+ Add param</button>
        </div>
        <div id="tab-auth" class="tab-pane">
          <div class="row" style="gap:8px;align-items:center;margin-bottom:8px">
            <label for="authType" class="muted">Type</label>
            <select id="authType" style="max-width:220px">
              <option value="none" selected>None</option>
              <option value="bearer">Bearer Token</option>
              <option value="basic">Basic Auth</option>
              <option value="apikey">API Key</option>
            </select>
          </div>
          <div id="authBearer" class="auth-pane" style="display:none">
            <input id="authBearerToken" type="text" placeholder="Token (without Bearer prefix)" />
          </div>
          <div id="authBasic" class="auth-pane" style="display:none">
            <div class="row">
              <input id="authBasicUser" type="text" placeholder="Username" />
              <input id="authBasicPass" type="text" placeholder="Password" />
            </div>
          </div>
          <div id="authApiKey" class="auth-pane" style="display:none">
            <div class="row">
              <input id="authApiKeyName" type="text" placeholder="Key name (e.g. X-API-Key)" />
              <input id="authApiKeyValue" type="text" placeholder="Key value" />
              <select id="authApiKeyIn" style="max-width:180px">
                <option value="header">In Header</option>
                <option value="query">In Query</option>
              </select>
            </div>
          </div>
        </div>
        <div id="tab-headers" class="tab-pane">
          <datalist id="headerKeySuggestions">
            <option value="Authorization"></option>
            <option value="X-API-Key"></option>
            <option value="X-Auth-Token"></option>
            <option value="Api-Key"></option>
            <option value="Cookie"></option>
            <option value="Content-Type"></option>
            <option value="Accept"></option>
          </datalist>
          <div class="kv-list" id="headersList"></div>
          <button class="link" data-add="headers">+ Add header</button>
        </div>
        <div id="tab-body" class="tab-pane">
          <div class="body-type">
            <label><input type="radio" name="bodyType" value="json" checked /> JSON</label>
            <label><input type="radio" name="bodyType" value="text" /> Text</label>
            <label><input type="radio" name="bodyType" value="form" /> x-www-form-urlencoded</label>
            <label><input type="radio" name="bodyType" value="multipart" /> multipart/form-data</label>
            <label><input type="radio" name="bodyType" value="file" /> Binary file</label>
          </div>
          <textarea id="body" class="templated" placeholder='{"name":"Alice"}'></textarea>
          <div id="multipartArea" class="kv-list" style="display:none"></div>
          <button class="link" data-add="multipart" style="display:none">+ Add form field</button>
          <div id="fileArea" class="file-area" style="display:none">
            <input id="binaryFile" type="file" />
            <input id="binaryContentType" type="text" placeholder="Content-Type (e.g. application/octet-stream)" />
          </div>
        </div>
      </div>

      <div id="requestPreview" class="preview" style="margin-top:10px">
        <div class="muted" style="margin-bottom:6px">Request Preview</div>
        <pre id="requestPreviewBody" class="code small"></pre>
      </div>
    </section>
        <section class="response hidden">
          <div class="row space-between">
            <h2>Response</h2>
            <div class="row" style="gap:8px;align-items:center">
              <div id="timing" class="badge">— ms</div>
              <div id="size" class="badge">— B</div>
              <div id="status" class="badge">—</div>
            </div>
          </div>
          <div class="response-tabs">
            <button class="resp-tab active" data-rtab="body">Body</button>
            <button class="resp-tab" data-rtab="headers">Headers</button>
          </div>
    <div class="response-meta" id="responseMeta"></div>
    <div id="errorBanner" class="error-banner hidden"></div>
          <div id="resp-pane-body" class="resp-pane active">
            <pre id="responseBody" class="code"></pre>
          </div>
          <div id="resp-pane-headers" class="resp-pane">
            <pre id="responseHeaders" class="code small"></pre>
          </div>
          <div class="row" style="margin-top:10px;gap:8px">
            <button id="saveResponseBtn">Save Response</button>
            <div style="flex:1"></div>
          </div>
        </section>
      </main>
    </div>

    <!-- Side Panels -->
    <div id="overlay" class="overlay hidden"></div>
    <aside id="panel-envs" class="sidepanel hidden">
      <div class="panel-header"><h3>Environments</h3><button class="close" data-close="envs">✖</button></div>
      <div class="row" style="gap:8px;align-items:center;margin-bottom:8px">
        <input id="envName" type="text" placeholder="Environment name" />
        <button id="createEnvBtn">Create</button>
      </div>
      <div class="envs">
        <div class="list" id="envsList"></div>
        <div>
          <h3 style="margin:8px 0">Variables</h3>
          <div id="envVarsList"></div>
          <button class="link" data-add="envVar">+ Add variable</button>
          <div class="muted" style="margin-top:6px">Use variables as {{varName}} in URL, headers, and body.</div>
        </div>
      </div>
    </aside>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
  </script>
  <script src="${jsUri}" nonce="${nonce}"></script>
</body>
</html>`;
}

function getNonce() {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
