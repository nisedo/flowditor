import * as vscode from 'vscode';
import { FunctionData } from '../types';
/**
 * Get document symbols from the current document
 */
export declare function getDocumentSymbols(uri: vscode.Uri): Promise<vscode.DocumentSymbol[]>;
/**
 * Get symbols from the current document with retry logic
 */
export declare function getDocumentSymbolsWithRetry(uri: vscode.Uri, maxRetries?: number): Promise<vscode.DocumentSymbol[]>;
/**
 * Show a quick pick to select a symbol from the current document
 * Prioritizes symbols currently visible in the editor
 */
export declare function showFunctionPicker(uri: vscode.Uri): Promise<FunctionData | undefined>;
/**
 * Get the function at the current cursor position
 */
export declare function getFunctionAtCursor(uri: vscode.Uri, position: vscode.Position): Promise<FunctionData | undefined>;
