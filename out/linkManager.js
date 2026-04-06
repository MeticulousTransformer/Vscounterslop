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
exports.LinkManager = void 0;
const vscode = __importStar(require("vscode"));
/**
 * Parses documents for @link:<groupName> annotations and maintains
 * a cached map of group -> lines and line -> group.
 *
 * Annotation syntax (works in any comment style):
 *   someCode(); // @link:groupName
 *   some_code() # @link:groupName
 */
class LinkManager {
    constructor() {
        this.groupMap = new Map();
        this.lineMap = new Map();
        this.versions = new Map();
    }
    /** Parse document; returns true if document was actually re-parsed. */
    parseDocument(doc) {
        const uri = doc.uri.toString();
        if (this.versions.get(uri) === doc.version) {
            return false;
        }
        this.versions.set(uri, doc.version);
        const groups = new Map();
        const byLine = new Map();
        for (let i = 0; i < doc.lineCount; i++) {
            const text = doc.lineAt(i).text;
            const match = LinkManager.PATTERN.exec(text);
            if (match) {
                const name = match[1];
                if (!groups.has(name)) {
                    groups.set(name, []);
                }
                groups.get(name).push(i);
                byLine.set(i, name);
            }
        }
        this.groupMap.set(uri, groups);
        this.lineMap.set(uri, byLine);
        return true;
    }
    getGroupForLine(uri, line) {
        return this.lineMap.get(uri)?.get(line);
    }
    getGroupLines(uri, group) {
        return this.groupMap.get(uri)?.get(group) ?? [];
    }
    getAllGroups(uri) {
        return this.groupMap.get(uri) ?? new Map();
    }
    getLineContext(doc, line) {
        const config = vscode.workspace.getConfiguration('linkedCode');
        const ctx = config.get('contextLines', 3);
        const startLine = Math.max(0, line - ctx);
        const endLine = Math.min(doc.lineCount - 1, line + ctx);
        const lines = [];
        for (let i = startLine; i <= endLine; i++) {
            lines.push(doc.lineAt(i).text);
        }
        return { startLine, endLine, lines, targetLine: line };
    }
    /** Next linked line in the same group after `currentLine`, wrapping around. */
    nextInGroup(uri, currentLine) {
        const group = this.getGroupForLine(uri, currentLine);
        if (!group) {
            return undefined;
        }
        const lines = this.getGroupLines(uri, group);
        if (lines.length < 2) {
            return undefined;
        }
        const idx = lines.indexOf(currentLine);
        return lines[(idx + 1) % lines.length];
    }
    prevInGroup(uri, currentLine) {
        const group = this.getGroupForLine(uri, currentLine);
        if (!group) {
            return undefined;
        }
        const lines = this.getGroupLines(uri, group);
        if (lines.length < 2) {
            return undefined;
        }
        const idx = lines.indexOf(currentLine);
        return lines[(idx - 1 + lines.length) % lines.length];
    }
    removeDocument(uri) {
        this.groupMap.delete(uri);
        this.lineMap.delete(uri);
        this.versions.delete(uri);
    }
}
exports.LinkManager = LinkManager;
LinkManager.PATTERN = /@link:(\w+)/;
//# sourceMappingURL=linkManager.js.map