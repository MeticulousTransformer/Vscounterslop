import * as vscode from 'vscode';

export interface LineContext {
    startLine: number;
    endLine: number;
    lines: string[];
    targetLine: number; // 0-indexed absolute
}

/**
 * Parses documents for @link:<groupName> annotations and maintains
 * a cached map of group -> lines and line -> group.
 *
 * Annotation syntax (works in any comment style):
 *   someCode(); // @link:groupName
 *   some_code() # @link:groupName
 */
export class LinkManager {
    private groupMap: Map<string, Map<string, number[]>> = new Map();
    private lineMap: Map<string, Map<number, string>> = new Map();
    private versions: Map<string, number> = new Map();

    private static readonly PATTERN = /@link:(\w+)/;

    /** Parse document; returns true if document was actually re-parsed. */
    parseDocument(doc: vscode.TextDocument): boolean {
        const uri = doc.uri.toString();
        if (this.versions.get(uri) === doc.version) {
            return false;
        }
        this.versions.set(uri, doc.version);

        const groups = new Map<string, number[]>();
        const byLine = new Map<number, string>();

        for (let i = 0; i < doc.lineCount; i++) {
            const text = doc.lineAt(i).text;
            const match = LinkManager.PATTERN.exec(text);
            if (match) {
                const name = match[1];
                if (!groups.has(name)) {
                    groups.set(name, []);
                }
                groups.get(name)!.push(i);
                byLine.set(i, name);
            }
        }

        this.groupMap.set(uri, groups);
        this.lineMap.set(uri, byLine);
        return true;
    }

    getGroupForLine(uri: string, line: number): string | undefined {
        return this.lineMap.get(uri)?.get(line);
    }

    getGroupLines(uri: string, group: string): number[] {
        return this.groupMap.get(uri)?.get(group) ?? [];
    }

    getAllGroups(uri: string): Map<string, number[]> {
        return this.groupMap.get(uri) ?? new Map();
    }

    getLineContext(doc: vscode.TextDocument, line: number): LineContext {
        const config = vscode.workspace.getConfiguration('linkedCode');
        const ctx = config.get<number>('contextLines', 3);

        const startLine = Math.max(0, line - ctx);
        const endLine = Math.min(doc.lineCount - 1, line + ctx);
        const lines: string[] = [];
        for (let i = startLine; i <= endLine; i++) {
            lines.push(doc.lineAt(i).text);
        }
        return { startLine, endLine, lines, targetLine: line };
    }

    /** Next linked line in the same group after `currentLine`, wrapping around. */
    nextInGroup(uri: string, currentLine: number): number | undefined {
        const group = this.getGroupForLine(uri, currentLine);
        if (!group) { return undefined; }
        const lines = this.getGroupLines(uri, group);
        if (lines.length < 2) { return undefined; }
        const idx = lines.indexOf(currentLine);
        return lines[(idx + 1) % lines.length];
    }

    prevInGroup(uri: string, currentLine: number): number | undefined {
        const group = this.getGroupForLine(uri, currentLine);
        if (!group) { return undefined; }
        const lines = this.getGroupLines(uri, group);
        if (lines.length < 2) { return undefined; }
        const idx = lines.indexOf(currentLine);
        return lines[(idx - 1 + lines.length) % lines.length];
    }

    removeDocument(uri: string): void {
        this.groupMap.delete(uri);
        this.lineMap.delete(uri);
        this.versions.delete(uri);
    }
}
