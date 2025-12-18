import * as vscode from 'vscode';
/**
 * Represents a function/method stored in a flow
 */
export interface FunctionData {
    id: string;
    name: string;
    uri: string;
    range: {
        start: {
            line: number;
            character: number;
        };
        end: {
            line: number;
            character: number;
        };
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
export declare class FlowItem extends vscode.TreeItem {
    readonly label: string;
    readonly collapsibleState: vscode.TreeItemCollapsibleState;
    readonly itemType: 'flow' | 'function';
    readonly itemId: string;
    readonly flowId?: string | undefined;
    readonly functionData?: FunctionData | undefined;
    constructor(label: string, collapsibleState: vscode.TreeItemCollapsibleState, itemType: 'flow' | 'function', itemId: string, flowId?: string | undefined, functionData?: FunctionData | undefined);
    private getIcon;
    private getTooltip;
    private getDescription;
}
/**
 * Export format for flows
 */
export interface FlowsExport {
    version: string;
    exportedAt: number;
    flows: FlowData[];
}
