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
exports.Highlighter = void 0;
const vscode = __importStar(require("vscode"));
class Highlighter {
    constructor(extensionUri) {
        const iconPath = vscode.Uri.joinPath(extensionUri, 'resources', 'link-icon.svg');
        this.peerDecoration = vscode.window.createTextEditorDecorationType({
            isWholeLine: true,
            backgroundColor: new vscode.ThemeColor('editor.findMatchHighlightBackground'),
            overviewRulerColor: new vscode.ThemeColor('editorOverviewRuler.findMatchForeground'),
            overviewRulerLane: vscode.OverviewRulerLane.Right,
            gutterIconPath: iconPath,
            gutterIconSize: 'contain',
        });
        this.cursorDecoration = vscode.window.createTextEditorDecorationType({
            isWholeLine: true,
            backgroundColor: new vscode.ThemeColor('editor.linkedEditingBackground'),
            borderWidth: '0 0 0 3px',
            borderStyle: 'solid',
            borderColor: new vscode.ThemeColor('editorBracketHighlight.foreground1'),
            overviewRulerColor: new vscode.ThemeColor('editorBracketHighlight.foreground1'),
            overviewRulerLane: vscode.OverviewRulerLane.Right,
            gutterIconPath: iconPath,
            gutterIconSize: 'contain',
        });
    }
    highlight(editor, groupLines, cursorLine, groupName) {
        const peers = [];
        const cursor = [];
        for (const line of groupLines) {
            const range = editor.document.lineAt(line).range;
            if (line === cursorLine) {
                cursor.push({
                    range,
                    hoverMessage: new vscode.MarkdownString(`**Linked Code** — group \`@link:${groupName}\`\n\n` +
                        `This line is linked to **${groupLines.length - 1}** other line(s). ` +
                        `Press \`Alt+N\` / \`Alt+P\` to navigate, \`Ctrl+Shift+L\` to open panel.`),
                });
            }
            else {
                peers.push({
                    range,
                    hoverMessage: new vscode.MarkdownString(`**Linked peer** — group \`@link:${groupName}\`\n\n` +
                        `Linked to line ${cursorLine + 1}. Press \`Alt+N\` / \`Alt+P\` to navigate.`),
                });
            }
        }
        editor.setDecorations(this.peerDecoration, peers);
        editor.setDecorations(this.cursorDecoration, cursor);
    }
    clear(editor) {
        editor.setDecorations(this.peerDecoration, []);
        editor.setDecorations(this.cursorDecoration, []);
    }
    dispose() {
        this.peerDecoration.dispose();
        this.cursorDecoration.dispose();
    }
}
exports.Highlighter = Highlighter;
//# sourceMappingURL=highlighter.js.map