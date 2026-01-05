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
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const FlowStorage_1 = require("./storage/FlowStorage");
const FlowsTreeProvider_1 = require("./providers/FlowsTreeProvider");
const FlowCodeLensProvider_1 = require("./providers/FlowCodeLensProvider");
const SlitherTreeProvider_1 = require("./providers/SlitherTreeProvider");
const commands_1 = require("./commands");
/**
 * Extension activation
 */
function activate(context) {
    console.log('Flowditor extension activated');
    // Initialize storage
    const storage = new FlowStorage_1.FlowStorage(context);
    // Initialize tree provider
    const flowsProvider = new FlowsTreeProvider_1.FlowsTreeProvider(storage);
    // Initialize code lens provider
    const codeLensProvider = new FlowCodeLensProvider_1.FlowCodeLensProvider(storage);
    // Initialize Slither tree provider
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    const slitherProvider = new SlitherTreeProvider_1.SlitherTreeProvider(workspaceFolder?.uri);
    // Register tree view for manual flows
    const treeView = vscode.window.createTreeView('flowditor.flowsView', {
        treeDataProvider: flowsProvider,
        showCollapseAll: true,
    });
    context.subscriptions.push(treeView);
    // Register tree view for Slither-detected flows
    const slitherTreeView = vscode.window.createTreeView('flowditor.slitherView', {
        treeDataProvider: slitherProvider,
        showCollapseAll: true,
    });
    context.subscriptions.push(slitherTreeView);
    // Register code lens provider for all file types
    context.subscriptions.push(vscode.languages.registerCodeLensProvider({ scheme: 'file' }, codeLensProvider));
    // Register all commands
    (0, commands_1.registerCommands)(context, storage, flowsProvider, treeView, codeLensProvider, slitherProvider);
}
/**
 * Extension deactivation
 */
function deactivate() {
    console.log('Flowditor extension deactivated');
}
//# sourceMappingURL=extension.js.map