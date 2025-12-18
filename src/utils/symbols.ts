import * as vscode from 'vscode';
import { FunctionData } from '../types';

/**
 * Symbol kinds that represent callable/executable code
 */
const CALLABLE_SYMBOL_KINDS: vscode.SymbolKind[] = [
  vscode.SymbolKind.Function,
  vscode.SymbolKind.Method,
  vscode.SymbolKind.Constructor,
];

/**
 * Get document symbols from the current document
 */
export async function getDocumentSymbols(
  uri: vscode.Uri
): Promise<vscode.DocumentSymbol[]> {
  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    uri
  );
  return symbols || [];
}

/**
 * Flatten nested document symbols into a flat array with parent context
 */
function flattenSymbols(
  symbols: vscode.DocumentSymbol[],
  parent?: string
): Array<{ symbol: vscode.DocumentSymbol; parent?: string }> {
  const result: Array<{ symbol: vscode.DocumentSymbol; parent?: string }> = [];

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
export async function getDocumentSymbolsWithRetry(
  uri: vscode.Uri,
  maxRetries: number = 5
): Promise<vscode.DocumentSymbol[]> {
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
function isSymbolVisible(
  symbol: vscode.DocumentSymbol,
  visibleRanges: readonly vscode.Range[]
): boolean {
  return visibleRanges.some((visibleRange) => {
    // Check if symbol's start line is within visible range
    return (
      symbol.range.start.line >= visibleRange.start.line &&
      symbol.range.start.line <= visibleRange.end.line
    );
  });
}

/**
 * Show a quick pick to select a symbol from the current document
 * Prioritizes symbols currently visible in the editor
 */
export async function showFunctionPicker(
  uri: vscode.Uri
): Promise<FunctionData | undefined> {
  const symbols = await getDocumentSymbolsWithRetry(uri);

  if (symbols.length === 0) {
    vscode.window.showInformationMessage(
      'No symbols found in the current document. Make sure a language extension is installed for this file type.'
    );
    return undefined;
  }

  const flattened = flattenSymbols(symbols);

  // Filter to only show callable symbols (functions, methods, constructors)
  const callableSymbols = flattened.filter(({ symbol }) =>
    CALLABLE_SYMBOL_KINDS.includes(symbol.kind)
  );

  if (callableSymbols.length === 0) {
    vscode.window.showInformationMessage(
      'No functions found in the current document.'
    );
    return undefined;
  }

  // Get visible ranges from the active editor
  const editor = vscode.window.activeTextEditor;
  const visibleRanges = editor?.visibleRanges || [];

  interface SymbolQuickPickItem extends vscode.QuickPickItem {
    symbol: vscode.DocumentSymbol;
    isVisible: boolean;
  }

  // Create items with visibility info
  const items: SymbolQuickPickItem[] = callableSymbols.map(({ symbol, parent }) => {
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
    if (a.isVisible && !b.isVisible) return -1;
    if (!a.isVisible && b.isVisible) return 1;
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

  const func: FunctionData = {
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
export async function getFunctionAtCursor(
  uri: vscode.Uri,
  position: vscode.Position
): Promise<FunctionData | undefined> {
  const symbols = await getDocumentSymbolsWithRetry(uri);

  if (symbols.length === 0) {
    return undefined;
  }

  const flattened = flattenSymbols(symbols);

  // Filter to callable symbols only
  const callableSymbols = flattened.filter(({ symbol }) =>
    CALLABLE_SYMBOL_KINDS.includes(symbol.kind)
  );

  // Find the smallest (most specific) function that contains the cursor
  let bestMatch: vscode.DocumentSymbol | undefined;
  let smallestRange = Infinity;

  for (const { symbol } of callableSymbols) {
    if (symbol.range.contains(position)) {
      const rangeSize =
        symbol.range.end.line - symbol.range.start.line;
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
function getSymbolKindLabel(kind: vscode.SymbolKind): string {
  const kindNames: Record<number, string> = {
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
