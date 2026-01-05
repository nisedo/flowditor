import * as vscode from 'vscode';
import { FlowData, FunctionData, FlowsExport } from '../types';

const STORAGE_FILENAME = 'flowditor.json';
const LAST_FLOW_KEY = 'flowditor.lastUsedFlow';
const EXPORT_VERSION = '1.0.0';

/**
 * Storage format for the JSON file
 */
interface StorageData {
  version: string;
  flows: FlowData[];
}

/**
 * Handles persistence of flows using .vscode/flowditor.json
 */
export class FlowStorage {
  constructor(private context: vscode.ExtensionContext) {}

  /**
   * Get the path to the storage file
   */
  private getStoragePath(): vscode.Uri | undefined {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return undefined;
    }
    return vscode.Uri.joinPath(workspaceFolders[0].uri, '.vscode', STORAGE_FILENAME);
  }

  /**
   * Get all flows from .vscode/flowditor.json
   */
  async getFlows(): Promise<FlowData[]> {
    const storagePath = this.getStoragePath();
    if (!storagePath) {
      return [];
    }

    try {
      const content = await vscode.workspace.fs.readFile(storagePath);
      const data: StorageData = JSON.parse(content.toString());
      return data.flows || [];
    } catch {
      // File doesn't exist or is invalid
      return [];
    }
  }

  /**
   * Save all flows to .vscode/flowditor.json
   */
  private async saveFlows(flows: FlowData[]): Promise<void> {
    const storagePath = this.getStoragePath();
    if (!storagePath) {
      vscode.window.showWarningMessage('No workspace folder open');
      return;
    }

    // Ensure .vscode directory exists
    const vscodeDir = vscode.Uri.joinPath(storagePath, '..');
    try {
      await vscode.workspace.fs.stat(vscodeDir);
    } catch {
      await vscode.workspace.fs.createDirectory(vscodeDir);
    }

    const data: StorageData = {
      version: EXPORT_VERSION,
      flows,
    };

    const content = JSON.stringify(data, null, 2);
    await vscode.workspace.fs.writeFile(storagePath, Buffer.from(content, 'utf-8'));
  }

  /**
   * Get a single flow by ID
   */
  async getFlow(id: string): Promise<FlowData | undefined> {
    const flows = await this.getFlows();
    return flows.find((f) => f.id === id);
  }

  /**
   * Create a new flow
   */
  async createFlow(name: string): Promise<FlowData> {
    const flows = await this.getFlows();
    const now = Date.now();

    const flow: FlowData = {
      id: this.generateId(),
      name,
      functions: [],
      createdAt: now,
      updatedAt: now,
    };

    flows.push(flow);
    await this.saveFlows(flows);
    return flow;
  }

  /**
   * Update a flow
   */
  async updateFlow(id: string, updates: Partial<FlowData>): Promise<void> {
    const flows = await this.getFlows();
    const index = flows.findIndex((f) => f.id === id);

    if (index !== -1) {
      flows[index] = {
        ...flows[index],
        ...updates,
        updatedAt: Date.now(),
      };
      await this.saveFlows(flows);
    }
  }

  /**
   * Delete a flow by ID
   */
  async deleteFlow(id: string): Promise<void> {
    let flows = await this.getFlows();
    flows = flows.filter((f) => f.id !== id);
    await this.saveFlows(flows);
  }

  /**
   * Rename a flow
   */
  async renameFlow(id: string, newName: string): Promise<void> {
    await this.updateFlow(id, { name: newName });
  }

  /**
   * Add a function to a flow
   */
  async addFunctionToFlow(flowId: string, func: FunctionData): Promise<boolean> {
    const flow = await this.getFlow(flowId);
    if (!flow) {
      return false;
    }

    // Check if function already exists in flow
    const exists = flow.functions.some(
      (f) =>
        f.uri === func.uri &&
        f.range.start.line === func.range.start.line &&
        f.name === func.name
    );

    if (exists) {
      return false;
    }

    flow.functions.push(func);
    await this.updateFlow(flowId, { functions: flow.functions });
    await this.setLastUsedFlow(flowId);
    return true;
  }

  /**
   * Get the last used flow ID
   */
  async getLastUsedFlow(): Promise<string | undefined> {
    return this.context.workspaceState.get<string>(LAST_FLOW_KEY);
  }

  /**
   * Set the last used flow ID
   */
  async setLastUsedFlow(flowId: string): Promise<void> {
    await this.context.workspaceState.update(LAST_FLOW_KEY, flowId);
  }

  /**
   * Remove a function from a flow
   */
  async removeFunctionFromFlow(flowId: string, functionId: string): Promise<void> {
    const flow = await this.getFlow(flowId);
    if (flow) {
      flow.functions = flow.functions.filter((f) => f.id !== functionId);
      await this.updateFlow(flowId, { functions: flow.functions });
    }
  }

  /**
   * Move a function within a flow to a new position
   * @param flowId The flow ID
   * @param functionId The function ID to move
   * @param targetIndex The target index (0-based) where the function should be placed
   */
  async moveFunctionInFlow(flowId: string, functionId: string, targetIndex: number): Promise<boolean> {
    const flow = await this.getFlow(flowId);
    if (!flow) {
      return false;
    }

    const currentIndex = flow.functions.findIndex((f) => f.id === functionId);
    if (currentIndex === -1 || currentIndex === targetIndex) {
      return false;
    }

    // Remove function from current position
    const [movedFunction] = flow.functions.splice(currentIndex, 1);

    // Insert at target position (adjust if removing shifted the index)
    const adjustedIndex = targetIndex > currentIndex ? targetIndex : targetIndex;
    flow.functions.splice(adjustedIndex, 0, movedFunction);

    await this.updateFlow(flowId, { functions: flow.functions });
    return true;
  }

  /**
   * Export all flows to a JSON file
   */
  async exportFlows(): Promise<void> {
    const flows = await this.getFlows();

    if (flows.length === 0) {
      vscode.window.showInformationMessage('No flows to export');
      return;
    }

    const exportData: FlowsExport = {
      version: EXPORT_VERSION,
      exportedAt: Date.now(),
      flows,
    };

    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file('flowditor-export.json'),
      filters: {
        JSON: ['json'],
      },
      saveLabel: 'Export Flows',
    });

    if (uri) {
      const content = JSON.stringify(exportData, null, 2);
      await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf-8'));
      vscode.window.showInformationMessage(`Exported ${flows.length} flow(s) to ${uri.fsPath}`);
    }
  }

  /**
   * Import flows from a JSON file
   */
  async importFlows(): Promise<number> {
    const uris = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: {
        JSON: ['json'],
      },
      openLabel: 'Import Flows',
    });

    if (!uris || uris.length === 0) {
      return 0;
    }

    const uri = uris[0];
    const content = await vscode.workspace.fs.readFile(uri);
    const json = content.toString();

    let importData: FlowsExport;
    try {
      importData = JSON.parse(json);
    } catch {
      vscode.window.showErrorMessage('Invalid JSON file');
      return 0;
    }

    if (!importData.flows || !Array.isArray(importData.flows)) {
      vscode.window.showErrorMessage('Invalid flow export format');
      return 0;
    }

    const existingFlows = await this.getFlows();
    const existingIds = new Set(existingFlows.map((f) => f.id));

    // Generate new IDs for imported flows to avoid conflicts
    let importedCount = 0;
    for (const flow of importData.flows) {
      const newFlow: FlowData = {
        ...flow,
        id: existingIds.has(flow.id) ? this.generateId() : flow.id,
        functions: flow.functions.map((f) => ({
          ...f,
          id: this.generateId(),
        })),
      };

      existingFlows.push(newFlow);
      existingIds.add(newFlow.id);
      importedCount++;
    }

    await this.saveFlows(existingFlows);
    vscode.window.showInformationMessage(`Imported ${importedCount} flow(s)`);
    return importedCount;
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }
}
