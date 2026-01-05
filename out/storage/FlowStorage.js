"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FlowStorage = void 0;
const vscode = __importStar(require("vscode"));
const STORAGE_FILENAME = 'flowditor.json';
const LAST_FLOW_KEY = 'flowditor.lastUsedFlow';
const EXPORT_VERSION = '1.0.0';
/**
 * Handles persistence of flows using .vscode/flowditor.json
 */
class FlowStorage {
    constructor(context) {
        this.context = context;
    }
    /**
     * Get the path to the storage file
     */
    getStoragePath() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            return undefined;
        }
        return vscode.Uri.joinPath(workspaceFolders[0].uri, '.vscode', STORAGE_FILENAME);
    }
    /**
     * Get all flows from .vscode/flowditor.json
     */
    async getFlows() {
        const storagePath = this.getStoragePath();
        if (!storagePath) {
            return [];
        }
        try {
            const content = await vscode.workspace.fs.readFile(storagePath);
            const data = JSON.parse(content.toString());
            return data.flows || [];
        }
        catch {
            // File doesn't exist or is invalid
            return [];
        }
    }
    /**
     * Save all flows to .vscode/flowditor.json
     */
    async saveFlows(flows) {
        const storagePath = this.getStoragePath();
        if (!storagePath) {
            vscode.window.showWarningMessage('No workspace folder open');
            return;
        }
        // Ensure .vscode directory exists
        const vscodeDir = vscode.Uri.joinPath(storagePath, '..');
        try {
            await vscode.workspace.fs.stat(vscodeDir);
        }
        catch {
            await vscode.workspace.fs.createDirectory(vscodeDir);
        }
        const data = {
            version: EXPORT_VERSION,
            flows,
        };
        const content = JSON.stringify(data, null, 2);
        await vscode.workspace.fs.writeFile(storagePath, Buffer.from(content, 'utf-8'));
    }
    /**
     * Get a single flow by ID
     */
    async getFlow(id) {
        const flows = await this.getFlows();
        return flows.find((f) => f.id === id);
    }
    /**
     * Create a new flow
     */
    async createFlow(name) {
        const flows = await this.getFlows();
        const now = Date.now();
        const flow = {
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
    async updateFlow(id, updates) {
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
    async deleteFlow(id) {
        let flows = await this.getFlows();
        flows = flows.filter((f) => f.id !== id);
        await this.saveFlows(flows);
    }
    /**
     * Rename a flow
     */
    async renameFlow(id, newName) {
        await this.updateFlow(id, { name: newName });
    }
    /**
     * Add a function to a flow
     */
    async addFunctionToFlow(flowId, func) {
        const flow = await this.getFlow(flowId);
        if (!flow) {
            return false;
        }
        // Check if function already exists in flow
        const exists = flow.functions.some((f) => f.uri === func.uri &&
            f.range.start.line === func.range.start.line &&
            f.name === func.name);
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
    async getLastUsedFlow() {
        return this.context.workspaceState.get(LAST_FLOW_KEY);
    }
    /**
     * Set the last used flow ID
     */
    async setLastUsedFlow(flowId) {
        await this.context.workspaceState.update(LAST_FLOW_KEY, flowId);
    }
    /**
     * Remove a function from a flow
     */
    async removeFunctionFromFlow(flowId, functionId) {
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
    async moveFunctionInFlow(flowId, functionId, targetIndex) {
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
    async exportFlows() {
        const flows = await this.getFlows();
        if (flows.length === 0) {
            vscode.window.showInformationMessage('No flows to export');
            return;
        }
        const exportData = {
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
    async importFlows() {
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
        let importData;
        try {
            importData = JSON.parse(json);
        }
        catch {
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
            const newFlow = {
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
    generateId() {
        return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
    }
}
exports.FlowStorage = FlowStorage;
//# sourceMappingURL=FlowStorage.js.map