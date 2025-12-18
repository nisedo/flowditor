import * as vscode from 'vscode';
import { FlowItem } from '../types';
import { FlowStorage } from '../storage/FlowStorage';
/**
 * Tree data provider for the flows view
 */
export declare class FlowsTreeProvider implements vscode.TreeDataProvider<FlowItem> {
    private storage;
    private _onDidChangeTreeData;
    readonly onDidChangeTreeData: vscode.Event<FlowItem | undefined | null | void>;
    constructor(storage: FlowStorage);
    /**
     * Refresh the entire tree or a specific element
     */
    refresh(element?: FlowItem): void;
    /**
     * Get tree item representation
     */
    getTreeItem(element: FlowItem): vscode.TreeItem;
    /**
     * Get children of an element
     */
    getChildren(element?: FlowItem): Promise<FlowItem[]>;
    /**
     * Get parent of an element (needed for reveal functionality)
     */
    getParent(element: FlowItem): vscode.ProviderResult<FlowItem>;
    /**
     * Get all flow items
     */
    private getFlowItems;
    /**
     * Get a single flow item by ID
     */
    private getFlowItem;
    /**
     * Get function items for a specific flow
     * Fetches current symbol positions to show accurate line numbers
     */
    private getFunctionItems;
    /**
     * Recursively find a symbol by name in the symbol tree
     */
    private findSymbolByName;
}
