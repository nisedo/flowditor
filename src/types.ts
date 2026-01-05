import * as vscode from 'vscode';

/**
 * Represents a function/method stored in a flow
 */
export interface FunctionData {
  id: string;
  name: string;
  uri: string;
  range: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  };
  containerName?: string;
  kind: vscode.SymbolKind;
}

/**
 * Represents a flow (collection of functions)
 */
export interface FlowData {
  id: string;
  name: string;
  functions: FunctionData[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Tree item for the flows view
 */
export class FlowItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly itemType: 'flow' | 'function',
    public readonly itemId: string,
    public readonly flowId?: string,
    public readonly functionData?: FunctionData
  ) {
    super(label, collapsibleState);

    this.contextValue = itemType;
    this.iconPath = this.getIcon();
    this.tooltip = this.getTooltip();

    if (itemType === 'function' && functionData) {
      const uri = vscode.Uri.parse(functionData.uri);

      this.command = {
        command: 'flowditor.goToFunction',
        title: 'Go to Function',
        arguments: [functionData],
      };

      this.description = this.getDescription(uri);
    }
  }

  private getIcon(): vscode.ThemeIcon {
    if (this.itemType === 'flow') {
      return new vscode.ThemeIcon('layers');
    }

    if (this.functionData) {
      switch (this.functionData.kind) {
        case vscode.SymbolKind.Function:
          return new vscode.ThemeIcon('symbol-function');
        case vscode.SymbolKind.Method:
          return new vscode.ThemeIcon('symbol-method');
        case vscode.SymbolKind.Constructor:
          return new vscode.ThemeIcon('symbol-constructor');
        case vscode.SymbolKind.Class:
          return new vscode.ThemeIcon('symbol-class');
        default:
          return new vscode.ThemeIcon('symbol-function');
      }
    }

    return new vscode.ThemeIcon('symbol-function');
  }

  private getTooltip(): string {
    if (this.itemType === 'flow') {
      return `Flow: ${this.label}`;
    }

    if (this.functionData) {
      const uri = vscode.Uri.parse(this.functionData.uri);
      const fileName = uri.path.split('/').pop() || '';
      const line = this.functionData.range.start.line + 1;
      return `${this.functionData.name} - ${fileName}:${line}`;
    }

    return this.label;
  }

  private getDescription(uri: vscode.Uri): string {
    const fileName = uri.path.split('/').pop() || '';
    const line = this.functionData?.range.start.line
      ? this.functionData.range.start.line + 1
      : 0;
    return `${fileName}:${line}`;
  }
}

/**
 * Export format for flows
 */
export interface FlowsExport {
  version: string;
  exportedAt: number;
  flows: FlowData[];
}

/**
 * Represents a flow auto-detected by Slither
 */
export interface SlitherFlowData extends FlowData {
  entryPoint: {
    contract: string;
    function: string;
    visibility: string;
  };
  source: 'slither';
}

/**
 * Tree item for the Slither flows view
 */
export class SlitherFlowItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly itemType: 'contract' | 'entry-point' | 'function',
    public readonly itemId: string,
    public readonly parentId?: string,
    public readonly functionData?: FunctionData,
    public readonly entryPointData?: { contract: string; function: string; visibility: string }
  ) {
    super(label, collapsibleState);

    this.contextValue = `slither-${itemType}`;
    this.iconPath = this.getIcon();
    this.tooltip = this.getTooltip();

    if (itemType === 'function' && functionData) {
      this.command = {
        command: 'flowditor.goToFunction',
        title: 'Go to Function',
        arguments: [functionData],
      };
      this.description = this.getDescription();
    }

    if (itemType === 'entry-point' && entryPointData) {
      this.description = entryPointData.visibility;
    }
  }

  private getIcon(): vscode.ThemeIcon {
    switch (this.itemType) {
      case 'contract':
        return new vscode.ThemeIcon('symbol-class');
      case 'entry-point':
        return new vscode.ThemeIcon('debug-start');
      case 'function':
        if (this.functionData) {
          switch (this.functionData.kind) {
            case vscode.SymbolKind.Function:
              return new vscode.ThemeIcon('symbol-function');
            case vscode.SymbolKind.Method:
              return new vscode.ThemeIcon('symbol-method');
            case vscode.SymbolKind.Constructor:
              return new vscode.ThemeIcon('symbol-constructor');
            default:
              return new vscode.ThemeIcon('symbol-function');
          }
        }
        return new vscode.ThemeIcon('symbol-function');
      default:
        return new vscode.ThemeIcon('symbol-function');
    }
  }

  private getTooltip(): string {
    switch (this.itemType) {
      case 'contract':
        return `Contract: ${this.label}`;
      case 'entry-point':
        if (this.entryPointData) {
          return `Entry Point: ${this.entryPointData.contract}.${this.entryPointData.function} (${this.entryPointData.visibility})`;
        }
        return `Entry Point: ${this.label}`;
      case 'function':
        if (this.functionData) {
          const uri = vscode.Uri.parse(this.functionData.uri);
          const fileName = uri.path.split('/').pop() || '';
          const line = this.functionData.range.start.line + 1;
          return `${this.functionData.name} - ${fileName}:${line}`;
        }
        return this.label;
      default:
        return this.label;
    }
  }

  private getDescription(): string {
    if (this.functionData) {
      const uri = vscode.Uri.parse(this.functionData.uri);
      const fileName = uri.path.split('/').pop() || '';
      const line = this.functionData.range.start.line + 1;
      return `${fileName}:${line}`;
    }
    return '';
  }
}
