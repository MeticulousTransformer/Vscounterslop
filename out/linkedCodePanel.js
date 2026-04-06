"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LinkedCodePanel = void 0;
const vscode = __importStar(require("vscode"));
class LinkedCodePanel {
    constructor(context) {
        this.context = context;
    }
    show(doc, groupName, linkManager) {
        if (!this.panel) {
            this.panel = vscode.window.createWebviewPanel('linkedCode', `Linked: ${groupName}`, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(this.context.extensionUri, 'resources'),
                ],
            });
            this.panel.onDidDispose(() => {
                this.panel = undefined;
            }, null, this.context.subscriptions);
            this.panel.webview.onDidReceiveMessage((message) => {
                if (message.command === 'jumpToLine') {
                    this.handleJump(message.uri, message.line);
                }
            }, null, this.context.subscriptions);
        }
        else {
            this.panel.reveal(vscode.ViewColumn.Beside, true);
        }
        this.renderPanel(doc, groupName, linkManager);
    }
    /** Update the panel content if the panel is already open. */
    update(doc, groupName, linkManager) {
        if (!this.panel) {
            return;
        }
        this.renderPanel(doc, groupName, linkManager);
    }
    isOpen() {
        return this.panel !== undefined;
    }
    renderPanel(doc, groupName, linkManager) {
        if (!this.panel) {
            return;
        }
        const lines = linkManager.getGroupLines(doc.uri.toString(), groupName);
        const snippets = lines.map(l => linkManager.getLineContext(doc, l));
        this.panel.title = `Linked: ${groupName}`;
        this.panel.webview.html = this.buildHtml(doc, groupName, snippets);
    }
    async handleJump(uri, line) {
        try {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(uri));
            const editor = await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
            const pos = new vscode.Position(line, 0);
            editor.selection = new vscode.Selection(pos, pos);
            editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
        }
        catch (e) {
            vscode.window.showErrorMessage(`Could not jump to line: ${e}`);
        }
    }
    buildHtml(doc, groupName, snippets) {
        const uri = doc.uri.toString();
        const cards = snippets.map(s => this.buildCard(uri, s, groupName)).join('\n');
        const count = snippets.length;
        return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-linkedcode'; style-src 'unsafe-inline';">
<title>Linked Code</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    background: var(--vscode-editor-background);
    color: var(--vscode-editor-foreground);
    padding: 0;
    line-height: 1.5;
  }

  /* ── Header ── */
  .header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 16px;
    background: var(--vscode-sideBarSectionHeader-background, var(--vscode-editor-background));
    border-bottom: 1px solid var(--vscode-widget-border, #444);
  }
  .header-title {
    font-weight: 700;
    font-size: 13px;
    color: var(--vscode-sideBarTitle-foreground, var(--vscode-editor-foreground));
  }
  .badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 10px;
    background: var(--vscode-activityBarBadge-background, #007acc);
    color: var(--vscode-activityBarBadge-foreground, #fff);
    letter-spacing: 0.3px;
  }
  .count {
    margin-left: auto;
    font-size: 11px;
    color: var(--vscode-descriptionForeground);
  }

  /* ── Card list ── */
  .card-list {
    padding: 12px 12px 32px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* ── Code card ── */
  .code-card {
    border: 1px solid var(--vscode-widget-border, #444);
    border-radius: 6px;
    overflow: hidden;
  }
  .card-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    background: var(--vscode-sideBarSectionHeader-background, #252526);
    border-bottom: 1px solid var(--vscode-widget-border, #444);
  }
  .card-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--vscode-sideBarTitle-foreground, #ccc);
    flex: 1;
  }
  .jump-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: var(--vscode-button-background, #0e639c);
    color: var(--vscode-button-foreground, #fff);
    border: none;
    border-radius: 3px;
    padding: 3px 10px;
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
  }
  .jump-btn:hover {
    background: var(--vscode-button-hoverBackground, #1177bb);
  }

  /* ── Code block ── */
  .code-block {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: var(--vscode-editor-font-size, 13px);
    line-height: 1.6;
    overflow-x: auto;
    padding: 6px 0;
  }
  .code-line {
    display: flex;
    padding: 0 12px;
    min-height: 20px;
  }
  .code-line.is-target {
    background: var(--vscode-editor-findMatchHighlightBackground, rgba(255,200,0,0.18));
    border-left: 3px solid var(--vscode-editorBracketHighlight-foreground1, #4ec9b0);
    padding-left: 9px; /* compensate for border */
  }
  .line-num {
    min-width: 38px;
    padding-right: 12px;
    text-align: right;
    color: var(--vscode-editorLineNumber-foreground, #858585);
    user-select: none;
    font-size: 11px;
    line-height: inherit;
  }
  .line-content {
    white-space: pre;
    flex: 1;
    overflow: hidden;
  }

  /* ── Empty state ── */
  .empty {
    text-align: center;
    padding: 40px 16px;
    color: var(--vscode-descriptionForeground);
    font-size: 13px;
  }
  .empty code {
    background: var(--vscode-textCodeBlock-background, rgba(255,255,255,0.1));
    padding: 1px 5px;
    border-radius: 3px;
    font-family: var(--vscode-editor-font-family, monospace);
  }
</style>
</head>
<body>

<div class="header">
  <span class="header-title">Linked Code</span>
  <span class="badge">@link:${this.esc(groupName)}</span>
  <span class="count">${count} location${count !== 1 ? 's' : ''}</span>
</div>

<div class="card-list">
${cards || `<div class="empty">No linked lines found for group <code>@link:${this.esc(groupName)}</code>.</div>`}
</div>

<script nonce="linkedcode">
const vscode = acquireVsCodeApi();
function jump(uri, line) {
  vscode.postMessage({ command: 'jumpToLine', uri, line });
}
</script>
</body>
</html>`;
    }
    buildCard(uri, snippet, groupName) {
        const relTarget = snippet.targetLine - snippet.startLine;
        const codeRows = snippet.lines.map((text, i) => {
            const absLine = snippet.startLine + i;
            const lineNum = absLine + 1;
            const isTarget = i === relTarget;
            const content = this.esc(text) || '&nbsp;';
            return `<div class="code-line${isTarget ? ' is-target' : ''}">` +
                `<span class="line-num">${lineNum}</span>` +
                `<span class="line-content">${content}</span>` +
                `</div>`;
        }).join('');
        const safeUri = this.esc(uri);
        return `<div class="code-card">
  <div class="card-header">
    <span class="card-label">Line ${snippet.targetLine + 1}</span>
    <button class="jump-btn" onclick="jump('${safeUri}', ${snippet.targetLine})">
      &#8594; Jump to line
    </button>
  </div>
  <div class="code-block">${codeRows}</div>
</div>`;
    }
    esc(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}
exports.LinkedCodePanel = LinkedCodePanel;
//# sourceMappingURL=linkedCodePanel.js.map