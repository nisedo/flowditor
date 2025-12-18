import * as vscode from 'vscode';
import { FlowStorage } from '../storage/FlowStorage';
/**
 * Provides CodeLens annotations showing which flows a function belongs to
 */
export declare class FlowCodeLensProvider implements vscode.CodeLensProvider {
    private storage;
    private _onDidChangeCodeLenses;
    readonly onDidChangeCodeLenses: vscode.Event<void>;
    constructor(storage: FlowStorage);
    /**
     * Refresh code lenses (call when flows change)
     */
    refresh(): void;
    provideCodeLenses(document: vscode.TextDocument, _token: vscode.CancellationToken): Promise<vscode.CodeLens[]>;
    resolveCodeLens(codeLens: vscode.CodeLens, _token: vscode.CancellationToken): vscode.CodeLens;
    /**
     * Build a map of function names to the flows they belong to
     */
    private buildFunctionFlowMap;
    /**
     * Recursively process symbols and create code lenses for matching functions
     */
    private processSymbols;
    /**
     * Check if symbol kind is a callable (function, method, constructor)
     */
    private isCallableSymbol;
}
