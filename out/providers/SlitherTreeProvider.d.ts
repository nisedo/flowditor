import * as vscode from 'vscode';
import { SlitherFlowItem } from '../types';
import { SlitherAnalysisResult, SlitherEntryPoint, CallGraphNode } from '../utils/slither';
/**
 * Tree data provider for Slither auto-detected flows
 */
export declare class SlitherTreeProvider implements vscode.TreeDataProvider<SlitherFlowItem> {
    private workspaceUri;
    private _onDidChangeTreeData;
    readonly onDidChangeTreeData: vscode.Event<SlitherFlowItem | undefined | null | void>;
    private analysisResult;
    private cachedFlows;
    private isAnalyzing;
    constructor(workspaceUri: vscode.Uri | undefined);
    /**
     * Refresh the tree view
     */
    refresh(): void;
    /**
     * Set the analysis result and refresh
     */
    setAnalysisResult(result: SlitherAnalysisResult): void;
    /**
     * Clear the analysis result
     */
    clearAnalysis(): void;
    /**
     * Check if analysis is available
     */
    hasAnalysis(): boolean;
    /**
     * Set analyzing state
     */
    setAnalyzing(analyzing: boolean): void;
    /**
     * Get tree item representation
     */
    getTreeItem(element: SlitherFlowItem): vscode.TreeItem;
    /**
     * Get children of an element
     */
    getChildren(element?: SlitherFlowItem): Promise<SlitherFlowItem[]>;
    /**
     * Get parent of an element
     */
    getParent(element: SlitherFlowItem): vscode.ProviderResult<SlitherFlowItem>;
    /**
     * Get contract items
     */
    private getContractItems;
    /**
     * Get entry point items for a contract
     */
    private getEntryPointItems;
    /**
     * Get function items for an entry point (call chain)
     */
    private getFunctionItems;
    /**
     * Get all entry points for export
     */
    getEntryPoints(): SlitherEntryPoint[];
    /**
     * Get the call graph
     */
    getCallGraph(): Map<string, CallGraphNode>;
}
