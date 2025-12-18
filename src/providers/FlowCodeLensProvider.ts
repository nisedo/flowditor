import * as vscode from 'vscode';
import { FlowStorage } from '../storage/FlowStorage';
import { FlowData } from '../types';

/**
 * Provides CodeLens annotations showing which flows a function belongs to
 */
export class FlowCodeLensProvider implements vscode.CodeLensProvider {
  private _onDidChangeCodeLenses: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();
  public readonly onDidChangeCodeLenses: vscode.Event<void> = this._onDidChangeCodeLenses.event;

  constructor(private storage: FlowStorage) {}

  /**
   * Refresh code lenses (call when flows change)
   */
  refresh(): void {
    this._onDidChangeCodeLenses.fire();
  }

  async provideCodeLenses(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): Promise<vscode.CodeLens[]> {
    const codeLenses: vscode.CodeLens[] = [];
    const documentUri = document.uri.toString();

    // Get all flows and build index of functions in this file
    const flows = await this.storage.getFlows();
    const functionFlowMap = this.buildFunctionFlowMap(flows, documentUri);

    if (functionFlowMap.size === 0) {
      return codeLenses;
    }

    // Get document symbols
    let symbols: vscode.DocumentSymbol[] | undefined;
    try {
      symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
        'vscode.executeDocumentSymbolProvider',
        document.uri
      );
    } catch {
      return codeLenses;
    }

    if (!symbols) {
      return codeLenses;
    }

    // Find matching symbols and create code lenses
    this.processSymbols(symbols, functionFlowMap, codeLenses);

    return codeLenses;
  }

  resolveCodeLens(
    codeLens: vscode.CodeLens,
    _token: vscode.CancellationToken
  ): vscode.CodeLens {
    // CodeLens command is already set in provideCodeLenses
    return codeLens;
  }

  /**
   * Build a map of function names to the flows they belong to
   */
  private buildFunctionFlowMap(
    flows: FlowData[],
    documentUri: string
  ): Map<string, { flowNames: string[]; flowIds: string[] }> {
    const map = new Map<string, { flowNames: string[]; flowIds: string[] }>();

    for (const flow of flows) {
      for (const func of flow.functions) {
        if (func.uri === documentUri) {
          const existing = map.get(func.name) || { flowNames: [], flowIds: [] };
          if (!existing.flowNames.includes(flow.name)) {
            existing.flowNames.push(flow.name);
            existing.flowIds.push(flow.id);
          }
          map.set(func.name, existing);
        }
      }
    }

    return map;
  }

  /**
   * Recursively process symbols and create code lenses for matching functions
   */
  private processSymbols(
    symbols: vscode.DocumentSymbol[],
    functionFlowMap: Map<string, { flowNames: string[]; flowIds: string[] }>,
    codeLenses: vscode.CodeLens[]
  ): void {
    for (const symbol of symbols) {
      // Check if this symbol is a function/method that's in a flow
      const flowInfo = functionFlowMap.get(symbol.name);
      if (flowInfo && this.isCallableSymbol(symbol.kind)) {
        const flowLabel = flowInfo.flowNames.length === 1
          ? `Flow: ${flowInfo.flowNames[0]}`
          : `Flows: ${flowInfo.flowNames.join(', ')}`;

        const codeLens = new vscode.CodeLens(symbol.range, {
          title: `$(list-tree) ${flowLabel}`,
          command: 'flowditor.revealInFlow',
          arguments: [flowInfo.flowIds[0], symbol.name],
          tooltip: `Click to reveal in Flowditor sidebar`,
        });

        codeLenses.push(codeLens);
      }

      // Process children
      if (symbol.children && symbol.children.length > 0) {
        this.processSymbols(symbol.children, functionFlowMap, codeLenses);
      }
    }
  }

  /**
   * Check if symbol kind is a callable (function, method, constructor)
   */
  private isCallableSymbol(kind: vscode.SymbolKind): boolean {
    return (
      kind === vscode.SymbolKind.Function ||
      kind === vscode.SymbolKind.Method ||
      kind === vscode.SymbolKind.Constructor
    );
  }
}
