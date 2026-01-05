import * as vscode from 'vscode';
import { FlowData, FunctionData } from '../types';
/**
 * Handles persistence of flows using .vscode/flowditor.json
 */
export declare class FlowStorage {
    private context;
    constructor(context: vscode.ExtensionContext);
    /**
     * Get the path to the storage file
     */
    private getStoragePath;
    /**
     * Get all flows from .vscode/flowditor.json
     */
    getFlows(): Promise<FlowData[]>;
    /**
     * Save all flows to .vscode/flowditor.json
     */
    private saveFlows;
    /**
     * Get a single flow by ID
     */
    getFlow(id: string): Promise<FlowData | undefined>;
    /**
     * Create a new flow
     */
    createFlow(name: string): Promise<FlowData>;
    /**
     * Update a flow
     */
    updateFlow(id: string, updates: Partial<FlowData>): Promise<void>;
    /**
     * Delete a flow by ID
     */
    deleteFlow(id: string): Promise<void>;
    /**
     * Rename a flow
     */
    renameFlow(id: string, newName: string): Promise<void>;
    /**
     * Add a function to a flow
     */
    addFunctionToFlow(flowId: string, func: FunctionData): Promise<boolean>;
    /**
     * Get the last used flow ID
     */
    getLastUsedFlow(): Promise<string | undefined>;
    /**
     * Set the last used flow ID
     */
    setLastUsedFlow(flowId: string): Promise<void>;
    /**
     * Remove a function from a flow
     */
    removeFunctionFromFlow(flowId: string, functionId: string): Promise<void>;
    /**
     * Move a function within a flow to a new position
     * @param flowId The flow ID
     * @param functionId The function ID to move
     * @param targetIndex The target index (0-based) where the function should be placed
     */
    moveFunctionInFlow(flowId: string, functionId: string, targetIndex: number): Promise<boolean>;
    /**
     * Export all flows to a JSON file
     */
    exportFlows(): Promise<void>;
    /**
     * Import flows from a JSON file
     */
    importFlows(): Promise<number>;
    /**
     * Generate a unique ID
     */
    private generateId;
}
