import * as vscode from 'vscode';
import * as path from 'path';

export class Highlighter {
    /** Decoration for linked peer lines (not the cursor line) */
    private peerDecoration: vscode.TextEditorDecorationType;
    /** Decoration for the line the cursor is currently on (part of a group) */
    private cursorDecoration: vscode.TextEditorDecorationType;

    constructor(extensionUri: vscode.Uri) {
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

    highlight(
        editor: vscode.TextEditor,
        groupLines: number[],
        cursorLine: number,
        groupName: string,
    ): void {
        const peers: vscode.DecorationOptions[] = [];
        const cursor: vscode.DecorationOptions[] = [];

        for (const line of groupLines) {
            const range = editor.document.lineAt(line).range;
            if (line === cursorLine) {
                cursor.push({
                    range,
                    hoverMessage: new vscode.MarkdownString(
                        `**Linked Code** — group \`@link:${groupName}\`\n\n` +
                        `This line is linked to **${groupLines.length - 1}** other line(s). ` +
                        `Press \`Alt+N\` / \`Alt+P\` to navigate, \`Ctrl+Shift+L\` to open panel.`,
                    ),
                });
            } else {
                peers.push({
                    range,
                    hoverMessage: new vscode.MarkdownString(
                        `**Linked peer** — group \`@link:${groupName}\`\n\n` +
                        `Linked to line ${cursorLine + 1}. Press \`Alt+N\` / \`Alt+P\` to navigate.`,
                    ),
                });
            }
        }

        editor.setDecorations(this.peerDecoration, peers);
        editor.setDecorations(this.cursorDecoration, cursor);
    }

    clear(editor: vscode.TextEditor): void {
        editor.setDecorations(this.peerDecoration, []);
        editor.setDecorations(this.cursorDecoration, []);
    }

    dispose(): void {
        this.peerDecoration.dispose();
        this.cursorDecoration.dispose();
    }
}
