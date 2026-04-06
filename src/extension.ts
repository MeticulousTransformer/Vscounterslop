import * as vscode from 'vscode';
import { LinkManager } from './linkManager';
import { Highlighter } from './highlighter';
import { LinkedCodePanel } from './linkedCodePanel';

export function activate(context: vscode.ExtensionContext): void {
    const linkManager = new LinkManager();
    const highlighter = new Highlighter(context.extensionUri);
    const panel = new LinkedCodePanel(context);

    // ── Status bar item ────────────────────────────────────────────────────
    const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBar.command = 'linkedCode.openPanel';
    statusBar.tooltip = 'Click to open Linked Code panel';
    context.subscriptions.push(statusBar);

    // ── Warning throttle ───────────────────────────────────────────────────
    // Tracks the last group+line we warned about; reset after 15s.
    let lastWarnKey = '';
    let warnTimer: ReturnType<typeof setTimeout> | undefined;
    let warnDebounce: ReturnType<typeof setTimeout> | undefined;

    function scheduleWarning(doc: vscode.TextDocument, group: string, changedLine: number): void {
        const key = `${doc.uri.toString()}|${group}|${changedLine}`;
        if (key === lastWarnKey) { return; }

        clearTimeout(warnDebounce);
        warnDebounce = setTimeout(() => {
            lastWarnKey = key;
            clearTimeout(warnTimer);
            warnTimer = setTimeout(() => { lastWarnKey = ''; }, 15_000);

            const peers = linkManager.getGroupLines(doc.uri.toString(), group)
                .filter(l => l !== changedLine);

            const msg =
                `Line ${changedLine + 1} is linked to ${peers.length} other line` +
                `${peers.length !== 1 ? 's' : ''} in group \`@link:${group}\`. ` +
                `Don't forget to update them!`;

            vscode.window.showWarningMessage(msg, 'Show Linked Code', 'Dismiss')
                .then(choice => {
                    if (choice === 'Show Linked Code') {
                        panel.show(doc, group, linkManager);
                    }
                });
        }, 900);
    }

    // ── Document change ────────────────────────────────────────────────────
    const onTextChange = vscode.workspace.onDidChangeTextDocument(event => {
        const doc = event.document;
        if (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'untitled') { return; }

        // Re-parse (cached if version unchanged, but version already bumped here)
        linkManager.parseDocument(doc);

        const config = vscode.workspace.getConfiguration('linkedCode');
        if (!config.get<boolean>('warnOnEdit', true)) { return; }

        for (const change of event.contentChanges) {
            // Only warn if the user actually typed something (not undo of annotation)
            if (change.text === '' && change.rangeLength === 0) { continue; }

            const changedLine = change.range.start.line;
            const group = linkManager.getGroupForLine(doc.uri.toString(), changedLine);
            if (!group) { continue; }

            const peers = linkManager.getGroupLines(doc.uri.toString(), group)
                .filter(l => l !== changedLine);
            if (peers.length === 0) { continue; }

            scheduleWarning(doc, group, changedLine);
        }

        // Keep the open panel up to date
        const editor = vscode.window.activeTextEditor;
        if (editor && editor.document === doc && panel.isOpen()) {
            const cursorLine = editor.selection.active.line;
            const group = linkManager.getGroupForLine(doc.uri.toString(), cursorLine);
            if (group) {
                panel.update(doc, group, linkManager);
            }
        }
    });

    // ── Cursor / selection change ─────────────────────────────────────────
    const onSelectionChange = vscode.window.onDidChangeTextEditorSelection(event => {
        const editor = event.textEditor;
        const doc = editor.document;
        if (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'untitled') { return; }

        linkManager.parseDocument(doc);

        const cursorLine = event.selections[0].active.line;
        const uri = doc.uri.toString();
        const group = linkManager.getGroupForLine(uri, cursorLine);

        const config = vscode.workspace.getConfiguration('linkedCode');

        if (group) {
            const groupLines = linkManager.getGroupLines(uri, group);

            // Highlight
            if (config.get<boolean>('highlightOnCursor', true)) {
                highlighter.highlight(editor, groupLines, cursorLine, group);
            }

            // Status bar
            statusBar.text = `$(link) @link:${group} (${groupLines.length})`;
            statusBar.show();

            // Auto-open panel
            if (config.get<boolean>('autoOpenPanel', false)) {
                panel.show(doc, group, linkManager);
            } else if (panel.isOpen()) {
                panel.update(doc, group, linkManager);
            }
        } else {
            highlighter.clear(editor);
            statusBar.hide();
        }
    });

    // ── Document close ─────────────────────────────────────────────────────
    const onDocClose = vscode.workspace.onDidCloseTextDocument(doc => {
        linkManager.removeDocument(doc.uri.toString());
    });

    // ── Commands ───────────────────────────────────────────────────────────

    /** Open the linked code panel for the current line */
    const cmdOpenPanel = vscode.commands.registerCommand('linkedCode.openPanel', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('Linked Code: No active editor.');
            return;
        }
        const doc = editor.document;
        const cursorLine = editor.selection.active.line;
        linkManager.parseDocument(doc);
        const group = linkManager.getGroupForLine(doc.uri.toString(), cursorLine);
        if (group) {
            panel.show(doc, group, linkManager);
        } else {
            vscode.window.showInformationMessage(
                'Linked Code: No @link annotation on this line. ' +
                'Add one with Ctrl+Shift+K (Cmd+Shift+K on Mac) or type // @link:groupName manually.',
            );
        }
    });

    /** Add a @link annotation to the current line */
    const cmdAddLink = vscode.commands.registerCommand('linkedCode.addLink', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }

        const doc = editor.document;
        const line = editor.selection.active.line;

        // Check if line already has a link
        const existing = linkManager.getGroupForLine(doc.uri.toString(), line);
        if (existing) {
            const choice = await vscode.window.showInformationMessage(
                `This line already has @link:${existing}. Replace it?`,
                'Yes', 'No',
            );
            if (choice !== 'Yes') { return; }
        }

        // Offer existing groups as quick picks plus option to create new
        linkManager.parseDocument(doc);
        const existingGroups = [...linkManager.getAllGroups(doc.uri.toString()).keys()];
        const picks: vscode.QuickPickItem[] = existingGroups.map(g => ({
            label: `@link:${g}`,
            description: `${linkManager.getGroupLines(doc.uri.toString(), g).length} line(s) already in group`,
        }));
        picks.unshift({ label: '$(add) Create new group…', description: '' });

        const picked = await vscode.window.showQuickPick(picks, {
            placeHolder: 'Select a link group or create a new one',
        });
        if (!picked) { return; }

        let groupName: string;
        if (picked.label.startsWith('$(add)')) {
            const input = await vscode.window.showInputBox({
                prompt: 'New link group name',
                placeHolder: 'e.g. validation, dbQuery, authFlow',
                validateInput: v =>
                    /^\w+$/.test(v) ? null : 'Only letters, numbers, and underscores allowed',
            });
            if (!input) { return; }
            groupName = input;
        } else {
            groupName = picked.label.replace('@link:', '');
        }

        // Remove old annotation if present
        const lineText = doc.lineAt(line).text;
        const cleaned = lineText.replace(/\s*(?:\/\/|#|<!--)\s*@link:\w+\s*(?:-->)?/, '');

        // Detect comment prefix from language
        const lang = doc.languageId;
        let prefix = '//';
        if (['python', 'ruby', 'shellscript', 'yaml', 'coffeescript', 'r'].includes(lang)) {
            prefix = '#';
        } else if (['html', 'xml', 'markdown'].includes(lang)) {
            prefix = '<!--';
        }

        const suffix = prefix === '<!--' ? ` <!-- @link:${groupName} -->` : ` ${prefix} @link:${groupName}`;

        await editor.edit(eb => {
            const fullRange = doc.lineAt(line).range;
            eb.replace(fullRange, cleaned + suffix);
        });

        vscode.window.showInformationMessage(
            `Linked Code: Line ${line + 1} added to group @link:${groupName}.`,
        );
    });

    /** Navigate to the next linked peer line */
    const cmdNext = vscode.commands.registerCommand('linkedCode.navigateNext', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }
        const doc = editor.document;
        const line = editor.selection.active.line;
        linkManager.parseDocument(doc);
        const next = linkManager.nextInGroup(doc.uri.toString(), line);
        if (next === undefined) {
            vscode.window.showInformationMessage('Linked Code: No linked lines on this line.');
            return;
        }
        const pos = new vscode.Position(next, 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    });

    /** Navigate to the previous linked peer line */
    const cmdPrev = vscode.commands.registerCommand('linkedCode.navigatePrev', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }
        const doc = editor.document;
        const line = editor.selection.active.line;
        linkManager.parseDocument(doc);
        const prev = linkManager.prevInGroup(doc.uri.toString(), line);
        if (prev === undefined) {
            vscode.window.showInformationMessage('Linked Code: No linked lines on this line.');
            return;
        }
        const pos = new vscode.Position(prev, 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    });

    // Pre-parse open documents
    vscode.workspace.textDocuments.forEach(doc => linkManager.parseDocument(doc));

    context.subscriptions.push(
        onTextChange,
        onSelectionChange,
        onDocClose,
        cmdOpenPanel,
        cmdAddLink,
        cmdNext,
        cmdPrev,
        { dispose: () => highlighter.dispose() },
        { dispose: () => clearTimeout(warnDebounce) },
        { dispose: () => clearTimeout(warnTimer) },
    );
}

export function deactivate(): void { /* nothing */ }
