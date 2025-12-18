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
exports.FlowsTreeProvider = void 0;
const vscode = __importStar(require("vscode"));
const types_1 = require("../types");
/**
 * Tree data provider for the flows view
 */
class FlowsTreeProvider {
    constructor(storage) {
        this.storage = storage;
        this._onDidChangeTreeData = new vscode.EventEmitter();
        this.onDidChangeTreeData = this._onDidChangeTreeData.event;
    }
    /**
     * Refresh the entire tree or a specific element
     */
    refresh(element) {
        this._onDidChangeTreeData.fire(element);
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
        if (!element) {
            // Root level: return all flows
            return this.getFlowItems();
        }
        if (element.itemType === 'flow') {
            // Flow level: return functions in this flow
            return this.getFunctionItems(element.itemId);
        }
        return [];
    }
    /**
     * Get parent of an element (needed for reveal functionality)
     */
    getParent(element) {
        if (element.itemType === 'function' && element.flowId) {
            // Return the parent flow
            return this.getFlowItem(element.flowId);
        }
        return undefined;
    }
    /**
     * Get all flow items
     */
    async getFlowItems() {
        const flows = await this.storage.getFlows();
        return flows.map((flow) => new types_1.FlowItem(flow.name, flow.functions.length > 0
            ? vscode.TreeItemCollapsibleState.Collapsed
            : vscode.TreeItemCollapsibleState.None, 'flow', flow.id));
    }
    /**
     * Get a single flow item by ID
     */
    async getFlowItem(flowId) {
        const flow = await this.storage.getFlow(flowId);
        if (!flow) {
            return undefined;
        }
        return new types_1.FlowItem(flow.name, flow.functions.length > 0
            ? vscode.TreeItemCollapsibleState.Collapsed
            : vscode.TreeItemCollapsibleState.None, 'flow', flow.id);
    }
    /**
     * Get function items for a specific flow
     * Fetches current symbol positions to show accurate line numbers
     */
    async getFunctionItems(flowId) {
        const flow = await this.storage.getFlow(flowId);
        if (!flow) {
            return [];
        }
        // Group functions by file URI to minimize symbol provider calls
        const functionsByUri = new Map();
        for (const func of flow.functions) {
            const existing = functionsByUri.get(func.uri) || [];
            existing.push(func);
            functionsByUri.set(func.uri, existing);
        }
        // Fetch current symbols for each file and update positions
        const updatedFunctions = [];
        for (const [uriStr, functions] of functionsByUri) {
            const uri = vscode.Uri.parse(uriStr);
            let symbols;
            try {
                symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri);
            }
            catch {
                // File might not exist or be accessible
            }
            for (const func of functions) {
                if (symbols) {
                    const currentSymbol = this.findSymbolByName(symbols, func.name);
                    if (currentSymbol) {
                        // Update with current position
                        updatedFunctions.push({
                            ...func,
                            range: {
                                start: {
                                    line: currentSymbol.range.start.line,
                                    character: currentSymbol.range.start.character,
                                },
                                end: {
                                    line: currentSymbol.range.end.line,
                                    character: currentSymbol.range.end.character,
                                },
                            },
                        });
                        continue;
                    }
                }
                // Fallback to stored position
                updatedFunctions.push(func);
            }
        }
        // Maintain original order
        const funcMap = new Map(updatedFunctions.map((f) => [f.id, f]));
        return flow.functions.map((func) => {
            const updated = funcMap.get(func.id) || func;
            return new types_1.FlowItem(updated.name, vscode.TreeItemCollapsibleState.None, 'function', updated.id, flowId, updated);
        });
    }
    /**
     * Recursively find a symbol by name in the symbol tree
     */
    findSymbolByName(symbols, name) {
        for (const symbol of symbols) {
            if (symbol.name === name) {
                return symbol;
            }
            if (symbol.children && symbol.children.length > 0) {
                const found = this.findSymbolByName(symbol.children, name);
                if (found) {
                    return found;
                }
            }
        }
        return undefined;
    }
}
exports.FlowsTreeProvider = FlowsTreeProvider;
//# sourceMappingURL=FlowsTreeProvider.js.map