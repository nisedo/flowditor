import * as vscode from 'vscode';
import { FlowItem, FunctionData } from '../types';
import { FlowStorage } from '../storage/FlowStorage';

/**
 * Tree data provider for the flows view
 */
export class FlowsTreeProvider implements vscode.TreeDataProvider<FlowItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<FlowItem | undefined | null | void> =
    new vscode.EventEmitter<FlowItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<FlowItem | undefined | null | void> =
    this._onDidChangeTreeData.event;

  constructor(private storage: FlowStorage) {}

  /**
   * Refresh the entire tree or a specific element
   */
  refresh(element?: FlowItem): void {
    this._onDidChangeTreeData.fire(element);
  }

  /**
   * Get tree item representation
   */
  getTreeItem(element: FlowItem): vscode.TreeItem {
    return element;
  }

  /**
   * Get children of an element
   */
  async getChildren(element?: FlowItem): Promise<FlowItem[]> {
    if (!element) {
      // Root level: return all flows
      return this.getFlowItems();
    }

    if (element.itemType === 'flow') {
      // Flow level: return functions in this flow
      return this.getFunctionItems(element.itemId);
    }

    return [];
  }

  /**
   * Get parent of an element (needed for reveal functionality)
   */
  getParent(element: FlowItem): vscode.ProviderResult<FlowItem> {
    if (element.itemType === 'function' && element.flowId) {
      // Return the parent flow
      return this.getFlowItem(element.flowId);
    }
    return undefined;
  }

  /**
   * Get all flow items
   */
  private async getFlowItems(): Promise<FlowItem[]> {
    const flows = await this.storage.getFlows();

    return flows.map(
      (flow) =>
        new FlowItem(
          flow.name,
          flow.functions.length > 0
            ? vscode.TreeItemCollapsibleState.Collapsed
            : vscode.TreeItemCollapsibleState.None,
          'flow',
          flow.id
        )
    );
  }

  /**
   * Get a single flow item by ID
   */
  private async getFlowItem(flowId: string): Promise<FlowItem | undefined> {
    const flow = await this.storage.getFlow(flowId);
    if (!flow) {
      return undefined;
    }

    return new FlowItem(
      flow.name,
      flow.functions.length > 0
        ? vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None,
      'flow',
      flow.id
    );
  }

  /**
   * Get function items for a specific flow
   * Fetches current symbol positions to show accurate line numbers
   */
  private async getFunctionItems(flowId: string): Promise<FlowItem[]> {
    const flow = await this.storage.getFlow(flowId);
    if (!flow) {
      return [];
    }

    // Group functions by file URI to minimize symbol provider calls
    const functionsByUri = new Map<string, FunctionData[]>();
    for (const func of flow.functions) {
      const existing = functionsByUri.get(func.uri) || [];
      existing.push(func);
      functionsByUri.set(func.uri, existing);
    }

    // Fetch current symbols for each file and update positions
    const updatedFunctions: FunctionData[] = [];
    for (const [uriStr, functions] of functionsByUri) {
      const uri = vscode.Uri.parse(uriStr);
      let symbols: vscode.DocumentSymbol[] | undefined;

      try {
        symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
          'vscode.executeDocumentSymbolProvider',
          uri
        );
      } catch {
        // File might not exist or be accessible
      }

      for (const func of functions) {
        if (symbols) {
          const currentSymbol = this.findSymbolByName(symbols, func.name);
          if (currentSymbol) {
            // Update with current position
            updatedFunctions.push({
              ...func,
              range: {
                start: {
                  line: currentSymbol.range.start.line,
                  character: currentSymbol.range.start.character,
                },
                end: {
                  line: currentSymbol.range.end.line,
                  character: currentSymbol.range.end.character,
                },
              },
            });
            continue;
          }
        }
        // Fallback to stored position
        updatedFunctions.push(func);
      }
    }

    // Maintain original order
    const funcMap = new Map(updatedFunctions.map((f) => [f.id, f]));
    return flow.functions.map((func) => {
      const updated = funcMap.get(func.id) || func;
      return new FlowItem(
        updated.name,
        vscode.TreeItemCollapsibleState.None,
        'function',
        updated.id,
        flowId,
        updated
      );
    });
  }

  /**
   * Recursively find a symbol by name in the symbol tree
   */
  private findSymbolByName(
    symbols: vscode.DocumentSymbol[],
    name: string
  ): vscode.DocumentSymbol | undefined {
    for (const symbol of symbols) {
      if (symbol.name === name) {
        return symbol;
      }
      if (symbol.children && symbol.children.length > 0) {
        const found = this.findSymbolByName(symbol.children, name);
        if (found) {
          return found;
        }
      }
    }
    return undefined;
  }
}
