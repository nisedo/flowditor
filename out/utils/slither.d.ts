import * as vscode from 'vscode';
import { FunctionData } from '../types';
/**
 * Represents a node in the Slither call graph
 */
export interface CallGraphNode {
    contract: string;
    function: string;
    fullName: string;
    visibility?: string;
    calledBy: string[];
    calls: string[];
}
/**
 * Represents an entry point detected by Slither
 */
export interface SlitherEntryPoint {
    contract: string;
    function: string;
    signature: string;
    visibility: string;
    modifiers: string[];
}
/**
 * Result of Slither analysis
 */
export interface SlitherAnalysisResult {
    success: boolean;
    error?: string;
    entryPoints: SlitherEntryPoint[];
    callGraph: Map<string, CallGraphNode>;
    contracts: string[];
}
/**
 * Check if Slither is installed and available
 */
export declare function checkSlitherInstalled(): Promise<boolean>;
/**
 * Run Slither analysis on a Solidity project
 */
export declare function runSlitherAnalysis(workspacePath: string, targetPath?: string): Promise<SlitherAnalysisResult>;
/**
 * Build flow from an entry point by traversing the call graph
 */
export declare function buildFlowFromEntryPoint(entryPoint: SlitherEntryPoint, callGraph: Map<string, CallGraphNode>, maxDepth?: number): string[];
/**
 * Map Slither function names to FunctionData by finding symbols in source files
 */
export declare function mapSlitherFunctionsToSource(functionNames: string[], workspaceUri: vscode.Uri): Promise<FunctionData[]>;
/**
 * Clean up temporary Slither files
 */
export declare function cleanupSlitherFiles(workspacePath: string): void;
