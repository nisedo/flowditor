import * as vscode from 'vscode';
import { SlitherFlowItem, FunctionData } from '../types';
import {
  SlitherAnalysisResult,
  SlitherEntryPoint,
  CallGraphNode,
  buildFlowFromEntryPoint,
  mapSlitherFunctionsToSource,
} from '../utils/slither';

/**
 * Cached flow data for an entry point
 */
interface CachedFlow {
  entryPoint: SlitherEntryPoint;
  functions: FunctionData[];
  functionNames: string[];
}

/**
 * Tree data provider for Slither auto-detected flows
 */
export class SlitherTreeProvider implements vscode.TreeDataProvider<SlitherFlowItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<SlitherFlowItem | undefined | null | void> =
    new vscode.EventEmitter<SlitherFlowItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<SlitherFlowItem | undefined | null | void> =
    this._onDidChangeTreeData.event;

  private analysisResult: SlitherAnalysisResult | null = null;
  private cachedFlows: Map<string, CachedFlow> = new Map();
  private isAnalyzing = false;

  constructor(private workspaceUri: vscode.Uri | undefined) {}

  /**
   * Refresh the tree view
   */
  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  /**
   * Set the analysis result and refresh
   */
  setAnalysisResult(result: SlitherAnalysisResult): void {
    this.analysisResult = result;
    this.cachedFlows.clear();
    this.refresh();
  }

  /**
   * Clear the analysis result
   */
  clearAnalysis(): void {
    this.analysisResult = null;
    this.cachedFlows.clear();
    this.refresh();
  }

  /**
   * Check if analysis is available
   */
  hasAnalysis(): boolean {
    return this.analysisResult !== null && this.analysisResult.success;
  }

  /**
   * Set analyzing state
   */
  setAnalyzing(analyzing: boolean): void {
    this.isAnalyzing = analyzing;
    this.refresh();
  }

  /**
   * Get tree item representation
   */
  getTreeItem(element: SlitherFlowItem): vscode.TreeItem {
    return element;
  }

  /**
   * Get children of an element
   */
  async getChildren(element?: SlitherFlowItem): Promise<SlitherFlowItem[]> {
    if (this.isAnalyzing) {
      // Show loading indicator
      const loadingItem = new SlitherFlowItem(
        'Analyzing with Slither...',
        vscode.TreeItemCollapsibleState.None,
        'contract',
        'loading'
      );
      loadingItem.iconPath = new vscode.ThemeIcon('loading~spin');
      return [loadingItem];
    }

    if (!this.analysisResult || !this.analysisResult.success) {
      if (this.analysisResult?.error) {
        // Show error
        const errorItem = new SlitherFlowItem(
          this.analysisResult.error,
          vscode.TreeItemCollapsibleState.None,
          'contract',
          'error'
        );
        errorItem.iconPath = new vscode.ThemeIcon('error');
        return [errorItem];
      }

      // Show "Run Slither Analysis" prompt
      const promptItem = new SlitherFlowItem(
        'Run Slither Analysis to detect flows',
        vscode.TreeItemCollapsibleState.None,
        'contract',
        'prompt'
      );
      promptItem.iconPath = new vscode.ThemeIcon('play');
      promptItem.command = {
        command: 'flowditor.runSlitherAnalysis',
        title: 'Run Slither Analysis',
      };
      return [promptItem];
    }

    if (!element) {
      // Root level: return contracts
      return this.getContractItems();
    }

    if (element.itemType === 'contract') {
      // Contract level: return entry points for this contract
      return this.getEntryPointItems(element.label as string);
    }

    if (element.itemType === 'entry-point' && element.entryPointData) {
      // Entry point level: return functions in the call chain
      return this.getFunctionItems(element.entryPointData);
    }

    return [];
  }

  /**
   * Get parent of an element
   */
  getParent(element: SlitherFlowItem): vscode.ProviderResult<SlitherFlowItem> {
    if (element.itemType === 'function' && element.parentId) {
      // Find the parent entry point
      const entryPoint = this.analysisResult?.entryPoints.find(
        (ep) => `${ep.contract}.${ep.function}` === element.parentId
      );
      if (entryPoint) {
        return new SlitherFlowItem(
          entryPoint.function,
          vscode.TreeItemCollapsibleState.Collapsed,
          'entry-point',
          `${entryPoint.contract}.${entryPoint.function}`,
          entryPoint.contract,
          undefined,
          {
            contract: entryPoint.contract,
            function: entryPoint.function,
            visibility: entryPoint.visibility,
          }
        );
      }
    }

    if (element.itemType === 'entry-point' && element.parentId) {
      // Find the parent contract
      return new SlitherFlowItem(
        element.parentId,
        vscode.TreeItemCollapsibleState.Collapsed,
        'contract',
        element.parentId
      );
    }

    return undefined;
  }

  /**
   * Get contract items
   */
  private getContractItems(): SlitherFlowItem[] {
    if (!this.analysisResult) {
      return [];
    }

    const contracts = this.analysisResult.contracts;

    if (contracts.length === 0) {
      const noContractsItem = new SlitherFlowItem(
        'No contracts found',
        vscode.TreeItemCollapsibleState.None,
        'contract',
        'no-contracts'
      );
      noContractsItem.iconPath = new vscode.ThemeIcon('info');
      return [noContractsItem];
    }

    return contracts.map(
      (contract) =>
        new SlitherFlowItem(
          contract,
          vscode.TreeItemCollapsibleState.Collapsed,
          'contract',
          contract
        )
    );
  }

  /**
   * Get entry point items for a contract
   */
  private getEntryPointItems(contractName: string): SlitherFlowItem[] {
    if (!this.analysisResult) {
      return [];
    }

    const entryPoints = this.analysisResult.entryPoints.filter(
      (ep) => ep.contract === contractName
    );

    if (entryPoints.length === 0) {
      const noEntryPointsItem = new SlitherFlowItem(
        'No entry points found',
        vscode.TreeItemCollapsibleState.None,
        'entry-point',
        `${contractName}-no-entry-points`,
        contractName
      );
      noEntryPointsItem.iconPath = new vscode.ThemeIcon('info');
      return [noEntryPointsItem];
    }

    return entryPoints.map(
      (ep) =>
        new SlitherFlowItem(
          ep.function,
          vscode.TreeItemCollapsibleState.Collapsed,
          'entry-point',
          `${ep.contract}.${ep.function}`,
          contractName,
          undefined,
          {
            contract: ep.contract,
            function: ep.function,
            visibility: ep.visibility,
          }
        )
    );
  }

  /**
   * Get function items for an entry point (call chain)
   */
  private async getFunctionItems(entryPointData: {
    contract: string;
    function: string;
    visibility: string;
  }): Promise<SlitherFlowItem[]> {
    if (!this.analysisResult || !this.workspaceUri) {
      return [];
    }

    const entryPointId = `${entryPointData.contract}.${entryPointData.function}`;

    // Check cache first
    let cachedFlow = this.cachedFlows.get(entryPointId);

    if (!cachedFlow) {
      // Build the flow from the call graph
      const entryPoint: SlitherEntryPoint = {
        contract: entryPointData.contract,
        function: entryPointData.function,
        signature: `${entryPointData.function}()`,
        visibility: entryPointData.visibility,
        modifiers: [],
      };

      const functionNames = buildFlowFromEntryPoint(
        entryPoint,
        this.analysisResult.callGraph
      );

      // Map function names to source locations
      const functions = await mapSlitherFunctionsToSource(
        functionNames,
        this.workspaceUri
      );

      cachedFlow = {
        entryPoint,
        functions,
        functionNames,
      };

      this.cachedFlows.set(entryPointId, cachedFlow);
    }

    if (cachedFlow.functions.length === 0) {
      // If no functions mapped, show the function names without source mapping
      if (cachedFlow.functionNames.length <= 1) {
        const noCallsItem = new SlitherFlowItem(
          'No internal calls detected',
          vscode.TreeItemCollapsibleState.None,
          'function',
          `${entryPointId}-no-calls`,
          entryPointId
        );
        noCallsItem.iconPath = new vscode.ThemeIcon('info');
        return [noCallsItem];
      }

      // Show function names without source mapping (skip the entry point itself)
      return cachedFlow.functionNames.slice(1).map((funcName, index) => {
        const item = new SlitherFlowItem(
          funcName,
          vscode.TreeItemCollapsibleState.None,
          'function',
          `${entryPointId}-${index}`,
          entryPointId
        );
        item.iconPath = new vscode.ThemeIcon('symbol-function');
        item.description = '(source not mapped)';
        return item;
      });
    }

    // Return mapped functions
    return cachedFlow.functions.map(
      (func, index) =>
        new SlitherFlowItem(
          func.name,
          vscode.TreeItemCollapsibleState.None,
          'function',
          func.id,
          entryPointId,
          func
        )
    );
  }

  /**
   * Get all entry points for export
   */
  getEntryPoints(): SlitherEntryPoint[] {
    return this.analysisResult?.entryPoints || [];
  }

  /**
   * Get the call graph
   */
  getCallGraph(): Map<string, CallGraphNode> {
    return this.analysisResult?.callGraph || new Map();
  }
}
