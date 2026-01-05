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
exports.SlitherFlowItem = exports.FlowItem = void 0;
const vscode = __importStar(require("vscode"));
/**
 * Tree item for the flows view
 */
class FlowItem extends vscode.TreeItem {
    constructor(label, collapsibleState, itemType, itemId, flowId, functionData) {
        super(label, collapsibleState);
        this.label = label;
        this.collapsibleState = collapsibleState;
        this.itemType = itemType;
        this.itemId = itemId;
        this.flowId = flowId;
        this.functionData = functionData;
        this.contextValue = itemType;
        this.iconPath = this.getIcon();
        this.tooltip = this.getTooltip();
        if (itemType === 'function' && functionData) {
            const uri = vscode.Uri.parse(functionData.uri);
            this.command = {
                command: 'flowditor.goToFunction',
                title: 'Go to Function',
                arguments: [functionData],
            };
            this.description = this.getDescription(uri);
        }
    }
    getIcon() {
        if (this.itemType === 'flow') {
            return new vscode.ThemeIcon('layers');
        }
        if (this.functionData) {
            switch (this.functionData.kind) {
                case vscode.SymbolKind.Function:
                    return new vscode.ThemeIcon('symbol-function');
                case vscode.SymbolKind.Method:
                    return new vscode.ThemeIcon('symbol-method');
                case vscode.SymbolKind.Constructor:
                    return new vscode.ThemeIcon('symbol-constructor');
                case vscode.SymbolKind.Class:
                    return new vscode.ThemeIcon('symbol-class');
                default:
                    return new vscode.ThemeIcon('symbol-function');
            }
        }
        return new vscode.ThemeIcon('symbol-function');
    }
    getTooltip() {
        if (this.itemType === 'flow') {
            return `Flow: ${this.label}`;
        }
        if (this.functionData) {
            const uri = vscode.Uri.parse(this.functionData.uri);
            const fileName = uri.path.split('/').pop() || '';
            const line = this.functionData.range.start.line + 1;
            return `${this.functionData.name} - ${fileName}:${line}`;
        }
        return this.label;
    }
    getDescription(uri) {
        const fileName = uri.path.split('/').pop() || '';
        const line = this.functionData?.range.start.line
            ? this.functionData.range.start.line + 1
            : 0;
        return `${fileName}:${line}`;
    }
}
exports.FlowItem = FlowItem;
/**
 * Tree item for the Slither flows view
 */
class SlitherFlowItem extends vscode.TreeItem {
    constructor(label, collapsibleState, itemType, itemId, parentId, functionData, entryPointData) {
        super(label, collapsibleState);
        this.label = label;
        this.collapsibleState = collapsibleState;
        this.itemType = itemType;
        this.itemId = itemId;
        this.parentId = parentId;
        this.functionData = functionData;
        this.entryPointData = entryPointData;
        this.contextValue = `slither-${itemType}`;
        this.iconPath = this.getIcon();
        this.tooltip = this.getTooltip();
        if (itemType === 'function' && functionData) {
            this.command = {
                command: 'flowditor.goToFunction',
                title: 'Go to Function',
                arguments: [functionData],
            };
            this.description = this.getDescription();
        }
        if (itemType === 'entry-point' && entryPointData) {
            this.description = entryPointData.visibility;
        }
    }
    getIcon() {
        switch (this.itemType) {
            case 'contract':
                return new vscode.ThemeIcon('symbol-class');
            case 'entry-point':
                return new vscode.ThemeIcon('debug-start');
            case 'function':
                if (this.functionData) {
                    switch (this.functionData.kind) {
                        case vscode.SymbolKind.Function:
                            return new vscode.ThemeIcon('symbol-function');
                        case vscode.SymbolKind.Method:
                            return new vscode.ThemeIcon('symbol-method');
                        case vscode.SymbolKind.Constructor:
                            return new vscode.ThemeIcon('symbol-constructor');
                        default:
                            return new vscode.ThemeIcon('symbol-function');
                    }
                }
                return new vscode.ThemeIcon('symbol-function');
            default:
                return new vscode.ThemeIcon('symbol-function');
        }
    }
    getTooltip() {
        switch (this.itemType) {
            case 'contract':
                return `Contract: ${this.label}`;
            case 'entry-point':
                if (this.entryPointData) {
                    return `Entry Point: ${this.entryPointData.contract}.${this.entryPointData.function} (${this.entryPointData.visibility})`;
                }
                return `Entry Point: ${this.label}`;
            case 'function':
                if (this.functionData) {
                    const uri = vscode.Uri.parse(this.functionData.uri);
                    const fileName = uri.path.split('/').pop() || '';
                    const line = this.functionData.range.start.line + 1;
                    return `${this.functionData.name} - ${fileName}:${line}`;
                }
                return this.label;
            default:
                return this.label;
        }
    }
    getDescription() {
        if (this.functionData) {
            const uri = vscode.Uri.parse(this.functionData.uri);
            const fileName = uri.path.split('/').pop() || '';
            const line = this.functionData.range.start.line + 1;
            return `${fileName}:${line}`;
        }
        return '';
    }
}
exports.SlitherFlowItem = SlitherFlowItem;
//# sourceMappingURL=types.js.map