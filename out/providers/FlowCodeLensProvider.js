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
exports.FlowCodeLensProvider = void 0;
const vscode = __importStar(require("vscode"));
/**
 * Provides CodeLens annotations showing which flows a function belongs to
 */
class FlowCodeLensProvider {
    constructor(storage) {
        this.storage = storage;
        this._onDidChangeCodeLenses = new vscode.EventEmitter();
        this.onDidChangeCodeLenses = this._onDidChangeCodeLenses.event;
    }
    /**
     * Refresh code lenses (call when flows change)
     */
    refresh() {
        this._onDidChangeCodeLenses.fire();
    }
    async provideCodeLenses(document, _token) {
        const codeLenses = [];
        const documentUri = document.uri.toString();
        // Get all flows and build index of functions in this file
        const flows = await this.storage.getFlows();
        const functionFlowMap = this.buildFunctionFlowMap(flows, documentUri);
        if (functionFlowMap.size === 0) {
            return codeLenses;
        }
        // Get document symbols
        let symbols;
        try {
            symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', document.uri);
        }
        catch {
            return codeLenses;
        }
        if (!symbols) {
            return codeLenses;
        }
        // Find matching symbols and create code lenses
        this.processSymbols(symbols, functionFlowMap, codeLenses);
        return codeLenses;
    }
    resolveCodeLens(codeLens, _token) {
        // CodeLens command is already set in provideCodeLenses
        return codeLens;
    }
    /**
     * Build a map of function names to the flows they belong to
     */
    buildFunctionFlowMap(flows, documentUri) {
        const map = new Map();
        for (const flow of flows) {
            for (const func of flow.functions) {
                if (func.uri === documentUri) {
                    const existing = map.get(func.name) || { flowNames: [], flowIds: [] };
                    if (!existing.flowNames.includes(flow.name)) {
                        existing.flowNames.push(flow.name);
                        existing.flowIds.push(flow.id);
                    }
                    map.set(func.name, existing);
                }
            }
        }
        return map;
    }
    /**
     * Recursively process symbols and create code lenses for matching functions
     */
    processSymbols(symbols, functionFlowMap, codeLenses) {
        for (const symbol of symbols) {
            // Check if this symbol is a function/method that's in a flow
            const flowInfo = functionFlowMap.get(symbol.name);
            if (flowInfo && this.isCallableSymbol(symbol.kind)) {
                const flowLabel = flowInfo.flowNames.length === 1
                    ? `Flow: ${flowInfo.flowNames[0]}`
                    : `Flows: ${flowInfo.flowNames.join(', ')}`;
                const codeLens = new vscode.CodeLens(symbol.range, {
                    title: `$(list-tree) ${flowLabel}`,
                    command: 'flowditor.revealInFlow',
                    arguments: [flowInfo.flowIds[0], symbol.name],
                    tooltip: `Click to reveal in Flowditor sidebar`,
                });
                codeLenses.push(codeLens);
            }
            // Process children
            if (symbol.children && symbol.children.length > 0) {
                this.processSymbols(symbol.children, functionFlowMap, codeLenses);
            }
        }
    }
    /**
     * Check if symbol kind is a callable (function, method, constructor)
     */
    isCallableSymbol(kind) {
        return (kind === vscode.SymbolKind.Function ||
            kind === vscode.SymbolKind.Method ||
            kind === vscode.SymbolKind.Constructor);
    }
}
exports.FlowCodeLensProvider = FlowCodeLensProvider;
//# sourceMappingURL=FlowCodeLensProvider.js.map