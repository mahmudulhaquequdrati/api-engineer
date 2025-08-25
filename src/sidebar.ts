import * as vscode from "vscode";

export function getSidebarWebviewContent(
  context: vscode.ExtensionContext,
  webview: vscode.Webview
) {
  const nonce = getNonce();
  const cssUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "styles.css")
  );
  const jsUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "sidebar.js")
  );

  return `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource};" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${cssUri}" rel="stylesheet" />
  <title>API Engineer</title>
    <style>
      body { padding: 8px; }
  .sb-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
      .sb-section { margin-top:10px; }
      .muted { opacity:0.8; font-size:12px; }
      .sb-empty { color: var(--vscode-descriptionForeground, #888); font-size:12px; margin:6px 0; }
      .history-row { cursor:pointer; }
      .collection-children { margin-left: 8px; }
      .btn-primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border:none; padding:4px 8px; border-radius:4px; }
      .btn { padding:3px 8px; border-radius:4px; border:1px solid var(--vscode-button-border, transparent); background: var(--vscode-input-background); color: var(--vscode-foreground); }
  .btn-hero { width:100%; padding:10px 12px; font-size:14px; font-weight:600; border-radius:6px; border:1px solid var(--vscode-button-border, transparent); background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  .sb-tabs { display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin:10px 0 8px; }
  .sb-tab { padding:6px 10px; border-radius:6px; border:1px solid var(--vscode-input-border, transparent); background: var(--vscode-input-background); color: var(--vscode-foreground); cursor:pointer; text-align:center; font-weight:600; }
  .sb-tab:hover { background: var(--vscode-inputOption-hoverBackground, var(--vscode-input-background)); }
  .sb-tab.active { background: var(--vscode-button-secondaryBackground, var(--vscode-button-background)); color: var(--vscode-button-foreground); border-color: var(--vscode-input-border, transparent); }
      .sb-pane { display:none; }
      .sb-pane.active { display:block; }
      .row { display:flex; gap:6px; align-items:center; }
      .kv { display:grid; grid-template-columns: 1fr 1fr auto; gap:6px; margin-top:6px; }
      .kv .row { gap:6px; }
      .danger { color: var(--vscode-errorForeground); }
      .icon-xs { padding: 2px 6px; }
    </style>
  </head>
  <body>
  <div class="sb-header"><strong>API Engineer</strong></div>
  <div class="row"><button id="sb-new" class="btn-hero">+ New Request</button></div>

    <div class="sb-tabs">
      <button class="sb-tab active" data-tab="history">History</button>
      <button class="sb-tab" data-tab="collections">Collections</button>
    </div>
    <div class="sb-pane active" data-pane="history">
      <div id="sb-history"></div>
      <div id="sb-history-empty" class="sb-empty" style="display:none">No history yet</div>
    </div>
    <div class="sb-pane" data-pane="collections">
      <div id="sb-collections"></div>
      <div id="sb-collections-empty" class="sb-empty" style="display:none">No collections</div>
    </div>

    <script nonce="${nonce}">const vscode = acquireVsCodeApi();</script>
    <script src="${jsUri}" nonce="${nonce}"></script>
  </body>
  </html>`;
}

function getNonce() {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++)
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  return text;
}
