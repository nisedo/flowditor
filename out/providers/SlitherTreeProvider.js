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
exports.SlitherTreeProvider = void 0;
const vscode = __importStar(require("vscode"));
const types_1 = require("../types");
const slither_1 = require("../utils/slither");
/**
 * Tree data provider for Slither auto-detected flows
 */
class SlitherTreeProvider {
    constructor(workspaceUri) {
        this.workspaceUri = workspaceUri;
        this._onDidChangeTreeData = new vscode.EventEmitter();
        this.onDidChangeTreeData = this._onDidChangeTreeData.event;
        this.analysisResult = null;
        this.cachedFlows = new Map();
        this.isAnalyzing = false;
    }
    /**
     * Refresh the tree view
     */
    refresh() {
        this._onDidChangeTreeData.fire();
    }
    /**
     * Set the analysis result and refresh
     */
    setAnalysisResult(result) {
        this.analysisResult = result;
        this.cachedFlows.clear();
        this.refresh();
    }
    /**
     * Clear the analysis result
     */
    clearAnalysis() {
        this.analysisResult = null;
        this.cachedFlows.clear();
        this.refresh();
    }
    /**
     * Check if analysis is available
     */
    hasAnalysis() {
        return this.analysisResult !== null && this.analysisResult.success;
    }
    /**
     * Set analyzing state
     */
    setAnalyzing(analyzing) {
        this.isAnalyzing = analyzing;
        this.refresh();
    }
    /**
     * Get tree item representation
     */
    getTreeItem(element) {
        return element;
    }
    /**
     * Get children of an element
     */
    async getChildren(element) {
        if (this.isAnalyzing) {
            // Show loading indicator
            const loadingItem = new types_1.SlitherFlowItem('Analyzing with Slither...', vscode.TreeItemCollapsibleState.None, 'contract', 'loading');
            loadingItem.iconPath = new vscode.ThemeIcon('loading~spin');
            return [loadingItem];
        }
        if (!this.analysisResult || !this.analysisResult.success) {
            if (this.analysisResult?.error) {
                // Show error
                const errorItem = new types_1.SlitherFlowItem(this.analysisResult.error, vscode.TreeItemCollapsibleState.None, 'contract', 'error');
                errorItem.iconPath = new vscode.ThemeIcon('error');
                return [errorItem];
            }
            // Show "Run Slither Analysis" prompt
            const promptItem = new types_1.SlitherFlowItem('Run Slither Analysis to detect flows', vscode.TreeItemCollapsibleState.None, 'contract', 'prompt');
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
            return this.getEntryPointItems(element.label);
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
    getParent(element) {
        if (element.itemType === 'function' && element.parentId) {
            // Find the parent entry point
            const entryPoint = this.analysisResult?.entryPoints.find((ep) => `${ep.contract}.${ep.function}` === element.parentId);
            if (entryPoint) {
                return new types_1.SlitherFlowItem(entryPoint.function, vscode.TreeItemCollapsibleState.Collapsed, 'entry-point', `${entryPoint.contract}.${entryPoint.function}`, entryPoint.contract, undefined, {
                    contract: entryPoint.contract,
                    function: entryPoint.function,
                    visibility: entryPoint.visibility,
                });
            }
        }
        if (element.itemType === 'entry-point' && element.parentId) {
            // Find the parent contract
            return new types_1.SlitherFlowItem(element.parentId, vscode.TreeItemCollapsibleState.Collapsed, 'contract', element.parentId);
        }
        return undefined;
    }
    /**
     * Get contract items
     */
    getContractItems() {
        if (!this.analysisResult) {
            return [];
        }
        const contracts = this.analysisResult.contracts;
        if (contracts.length === 0) {
            const noContractsItem = new types_1.SlitherFlowItem('No contracts found', vscode.TreeItemCollapsibleState.None, 'contract', 'no-contracts');
            noContractsItem.iconPath = new vscode.ThemeIcon('info');
            return [noContractsItem];
        }
        return contracts.map((contract) => new types_1.SlitherFlowItem(contract, vscode.TreeItemCollapsibleState.Collapsed, 'contract', contract));
    }
    /**
     * Get entry point items for a contract
     */
    getEntryPointItems(contractName) {
        if (!this.analysisResult) {
            return [];
        }
        const entryPoints = this.analysisResult.entryPoints.filter((ep) => ep.contract === contractName);
        if (entryPoints.length === 0) {
            const noEntryPointsItem = new types_1.SlitherFlowItem('No entry points found', vscode.TreeItemCollapsibleState.None, 'entry-point', `${contractName}-no-entry-points`, contractName);
            noEntryPointsItem.iconPath = new vscode.ThemeIcon('info');
            return [noEntryPointsItem];
        }
        return entryPoints.map((ep) => new types_1.SlitherFlowItem(ep.function, vscode.TreeItemCollapsibleState.Collapsed, 'entry-point', `${ep.contract}.${ep.function}`, contractName, undefined, {
            contract: ep.contract,
            function: ep.function,
            visibility: ep.visibility,
        }));
    }
    /**
     * Get function items for an entry point (call chain)
     */
    async getFunctionItems(entryPointData) {
        if (!this.analysisResult || !this.workspaceUri) {
            return [];
        }
        const entryPointId = `${entryPointData.contract}.${entryPointData.function}`;
        // Check cache first
        let cachedFlow = this.cachedFlows.get(entryPointId);
        if (!cachedFlow) {
            // Build the flow from the call graph
            const entryPoint = {
                contract: entryPointData.contract,
                function: entryPointData.function,
                signature: `${entryPointData.function}()`,
                visibility: entryPointData.visibility,
                modifiers: [],
            };
            const functionNames = (0, slither_1.buildFlowFromEntryPoint)(entryPoint, this.analysisResult.callGraph);
            // Map function names to source locations
            const functions = await (0, slither_1.mapSlitherFunctionsToSource)(functionNames, this.workspaceUri);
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
                const noCallsItem = new types_1.SlitherFlowItem('No internal calls detected', vscode.TreeItemCollapsibleState.None, 'function', `${entryPointId}-no-calls`, entryPointId);
                noCallsItem.iconPath = new vscode.ThemeIcon('info');
                return [noCallsItem];
            }
            // Show function names without source mapping (skip the entry point itself)
            return cachedFlow.functionNames.slice(1).map((funcName, index) => {
                const item = new types_1.SlitherFlowItem(funcName, vscode.TreeItemCollapsibleState.None, 'function', `${entryPointId}-${index}`, entryPointId);
                item.iconPath = new vscode.ThemeIcon('symbol-function');
                item.description = '(source not mapped)';
                return item;
            });
        }
        // Return mapped functions
        return cachedFlow.functions.map((func, index) => new types_1.SlitherFlowItem(func.name, vscode.TreeItemCollapsibleState.None, 'function', func.id, entryPointId, func));
    }
    /**
     * Get all entry points for export
     */
    getEntryPoints() {
        return this.analysisResult?.entryPoints || [];
    }
    /**
     * Get the call graph
     */
    getCallGraph() {
        return this.analysisResult?.callGraph || new Map();
    }
}
exports.SlitherTreeProvider = SlitherTreeProvider;
//# sourceMappingURL=SlitherTreeProvider.js.map