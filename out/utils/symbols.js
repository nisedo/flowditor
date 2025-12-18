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
exports.getDocumentSymbols = getDocumentSymbols;
exports.getDocumentSymbolsWithRetry = getDocumentSymbolsWithRetry;
exports.showFunctionPicker = showFunctionPicker;
exports.getFunctionAtCursor = getFunctionAtCursor;
const vscode = __importStar(require("vscode"));
/**
 * Symbol kinds that represent callable/executable code
 */
const CALLABLE_SYMBOL_KINDS = [
    vscode.SymbolKind.Function,
    vscode.SymbolKind.Method,
    vscode.SymbolKind.Constructor,
];
/**
 * Get document symbols from the current document
 */
async function getDocumentSymbols(uri) {
    const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri);
    return symbols || [];
}
/**
 * Flatten nested document symbols into a flat array with parent context
 */
function flattenSymbols(symbols, parent) {
    const result = [];
    for (const sym of symbols) {
        result.push({ symbol: sym, parent });
        if (sym.children && sym.children.length > 0) {
            result.push(...flattenSymbols(sym.children, sym.name));
        }
    }
    return result;
}
/**
 * Get symbols from the current document with retry logic
 */
async function getDocumentSymbolsWithRetry(uri, maxRetries = 5) {
    for (let i = 0; i < maxRetries; i++) {
        const symbols = await getDocumentSymbols(uri);
        if (symbols && symbols.length > 0) {
            return symbols;
        }
        // Wait before retrying (language server may still be starting)
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return [];
}
/**
 * Check if a symbol's range intersects with any of the visible ranges
 */
function isSymbolVisible(symbol, visibleRanges) {
    return visibleRanges.some((visibleRange) => {
        // Check if symbol's start line is within visible range
        return (symbol.range.start.line >= visibleRange.start.line &&
            symbol.range.start.line <= visibleRange.end.line);
    });
}
/**
 * Show a quick pick to select a symbol from the current document
 * Prioritizes symbols currently visible in the editor
 */
async function showFunctionPicker(uri) {
    const symbols = await getDocumentSymbolsWithRetry(uri);
    if (symbols.length === 0) {
        vscode.window.showInformationMessage('No symbols found in the current document. Make sure a language extension is installed for this file type.');
        return undefined;
    }
    const flattened = flattenSymbols(symbols);
    // Filter to only show callable symbols (functions, methods, constructors)
    const callableSymbols = flattened.filter(({ symbol }) => CALLABLE_SYMBOL_KINDS.includes(symbol.kind));
    if (callableSymbols.length === 0) {
        vscode.window.showInformationMessage('No functions found in the current document.');
        return undefined;
    }
    // Get visible ranges from the active editor
    const editor = vscode.window.activeTextEditor;
    const visibleRanges = editor?.visibleRanges || [];
    // Create items with visibility info
    const items = callableSymbols.map(({ symbol, parent }) => {
        const visible = isSymbolVisible(symbol, visibleRanges);
        return {
            label: visible ? `$(eye) ${symbol.name}` : symbol.name,
            description: parent
                ? `${parent} - Line ${symbol.range.start.line + 1}`
                : `Line ${symbol.range.start.line + 1}`,
            detail: getSymbolKindLabel(symbol.kind),
            symbol,
            isVisible: visible,
        };
    });
    // Sort: visible items first, then by line number
    items.sort((a, b) => {
        if (a.isVisible && !b.isVisible)
            return -1;
        if (!a.isVisible && b.isVisible)
            return 1;
        return a.symbol.range.start.line - b.symbol.range.start.line;
    });
    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select a symbol to add to the flow',
        matchOnDescription: true,
        matchOnDetail: true,
    });
    if (!selected) {
        return undefined;
    }
    const func = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
        name: selected.symbol.name,
        uri: uri.toString(),
        range: {
            start: {
                line: selected.symbol.range.start.line,
                character: selected.symbol.range.start.character,
            },
            end: {
                line: selected.symbol.range.end.line,
                character: selected.symbol.range.end.character,
            },
        },
        kind: selected.symbol.kind,
    };
    return func;
}
/**
 * Get the function at the current cursor position
 */
async function getFunctionAtCursor(uri, position) {
    const symbols = await getDocumentSymbolsWithRetry(uri);
    if (symbols.length === 0) {
        return undefined;
    }
    const flattened = flattenSymbols(symbols);
    // Filter to callable symbols only
    const callableSymbols = flattened.filter(({ symbol }) => CALLABLE_SYMBOL_KINDS.includes(symbol.kind));
    // Find the smallest (most specific) function that contains the cursor
    let bestMatch;
    let smallestRange = Infinity;
    for (const { symbol } of callableSymbols) {
        if (symbol.range.contains(position)) {
            const rangeSize = symbol.range.end.line - symbol.range.start.line;
            if (rangeSize < smallestRange) {
                smallestRange = rangeSize;
                bestMatch = symbol;
            }
        }
    }
    if (!bestMatch) {
        return undefined;
    }
    return {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
        name: bestMatch.name,
        uri: uri.toString(),
        range: {
            start: {
                line: bestMatch.range.start.line,
                character: bestMatch.range.start.character,
            },
            end: {
                line: bestMatch.range.end.line,
                character: bestMatch.range.end.character,
            },
        },
        kind: bestMatch.kind,
    };
}
/**
 * Get a human-readable label for a symbol kind
 */
function getSymbolKindLabel(kind) {
    const kindNames = {
        [vscode.SymbolKind.File]: 'File',
        [vscode.SymbolKind.Module]: 'Module',
        [vscode.SymbolKind.Namespace]: 'Namespace',
        [vscode.SymbolKind.Package]: 'Package',
        [vscode.SymbolKind.Class]: 'Class',
        [vscode.SymbolKind.Method]: 'Method',
        [vscode.SymbolKind.Property]: 'Property',
        [vscode.SymbolKind.Field]: 'Field',
        [vscode.SymbolKind.Constructor]: 'Constructor',
        [vscode.SymbolKind.Enum]: 'Enum',
        [vscode.SymbolKind.Interface]: 'Interface',
        [vscode.SymbolKind.Function]: 'Function',
        [vscode.SymbolKind.Variable]: 'Variable',
        [vscode.SymbolKind.Constant]: 'Constant',
        [vscode.SymbolKind.String]: 'String',
        [vscode.SymbolKind.Number]: 'Number',
        [vscode.SymbolKind.Boolean]: 'Boolean',
        [vscode.SymbolKind.Array]: 'Array',
        [vscode.SymbolKind.Object]: 'Object',
        [vscode.SymbolKind.Key]: 'Key',
        [vscode.SymbolKind.Null]: 'Null',
        [vscode.SymbolKind.EnumMember]: 'Enum Member',
        [vscode.SymbolKind.Struct]: 'Struct',
        [vscode.SymbolKind.Event]: 'Event',
        [vscode.SymbolKind.Operator]: 'Operator',
        [vscode.SymbolKind.TypeParameter]: 'Type Parameter',
    };
    return kindNames[kind] || 'Symbol';
}
//# sourceMappingURL=symbols.js.map