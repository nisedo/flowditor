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
exports.registerCommands = registerCommands;
const vscode = __importStar(require("vscode"));
const types_1 = require("../types");
const symbols_1 = require("../utils/symbols");
/**
 * Decoration type for highlighting navigated functions
 */
const highlightDecoration = vscode.window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor('editor.findMatchHighlightBackground'),
    isWholeLine: true,
});
/**
 * Helper to refresh both tree and code lenses
 */
function refreshAll(provider, codeLensProvider) {
    provider.refresh();
    codeLensProvider.refresh();
}
/**
 * Register all extension commands
 */
function registerCommands(context, storage, provider, treeView, codeLensProvider) {
    // Create new flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.createFlow', async () => {
        const name = await vscode.window.showInputBox({
            placeHolder: 'Enter flow name',
            prompt: 'Create a new audit flow',
            validateInput: (value) => {
                if (!value || value.trim().length === 0) {
                    return 'Flow name cannot be empty';
                }
                return null;
            },
        });
        if (name) {
            await storage.createFlow(name.trim());
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`Flow "${name}" created`);
        }
    }));
    // Create flow from function
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.createFlowFromFunction', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor');
            return;
        }
        const func = await (0, symbols_1.showFunctionPicker)(editor.document.uri);
        if (!func) {
            return;
        }
        const name = await vscode.window.showInputBox({
            placeHolder: 'Enter flow name',
            prompt: 'Create a new audit flow',
            value: func.name,
            validateInput: (value) => {
                if (!value || value.trim().length === 0) {
                    return 'Flow name cannot be empty';
                }
                return null;
            },
        });
        if (name) {
            const flow = await storage.createFlow(name.trim());
            await storage.addFunctionToFlow(flow.id, func);
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`Flow "${name}" created with function "${func.name}"`);
        }
    }));
    // Add function to flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.addFunctionToFlow', async (flowItem) => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor');
            return;
        }
        let flowId;
        if (flowItem && flowItem.itemType === 'flow') {
            flowId = flowItem.itemId;
        }
        else {
            // Show flow picker
            const flows = await storage.getFlows();
            if (flows.length === 0) {
                vscode.window.showWarningMessage('No flows exist. Create a flow first.');
                return;
            }
            const selected = await vscode.window.showQuickPick(flows.map((f) => ({
                label: f.name,
                description: `${f.functions.length} function(s)`,
                flowId: f.id,
            })), {
                placeHolder: 'Select a flow to add the function to',
            });
            if (!selected) {
                return;
            }
            flowId = selected.flowId;
        }
        const func = await (0, symbols_1.showFunctionPicker)(editor.document.uri);
        if (!func) {
            return;
        }
        const added = await storage.addFunctionToFlow(flowId, func);
        if (added) {
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`Function "${func.name}" added to flow`);
        }
        else {
            vscode.window.showWarningMessage(`Function "${func.name}" already exists in the flow`);
        }
    }));
    // Rename flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.renameFlow', async (flowItem) => {
        if (!flowItem || flowItem.itemType !== 'flow') {
            return;
        }
        const newName = await vscode.window.showInputBox({
            placeHolder: 'Enter new flow name',
            prompt: 'Rename flow',
            value: flowItem.label,
            validateInput: (value) => {
                if (!value || value.trim().length === 0) {
                    return 'Flow name cannot be empty';
                }
                return null;
            },
        });
        if (newName) {
            await storage.renameFlow(flowItem.itemId, newName.trim());
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`Flow renamed to "${newName}"`);
        }
    }));
    // Delete flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.deleteFlow', async (flowItem) => {
        if (!flowItem || flowItem.itemType !== 'flow') {
            return;
        }
        const confirm = await vscode.window.showQuickPick(['Yes', 'No'], {
            placeHolder: `Delete flow "${flowItem.label}"?`,
        });
        if (confirm === 'Yes') {
            await storage.deleteFlow(flowItem.itemId);
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`Flow "${flowItem.label}" deleted`);
        }
    }));
    // Remove function from flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.removeFunction', async (flowItem) => {
        if (!flowItem || flowItem.itemType !== 'function' || !flowItem.flowId) {
            return;
        }
        await storage.removeFunctionFromFlow(flowItem.flowId, flowItem.itemId);
        refreshAll(provider, codeLensProvider);
        vscode.window.showInformationMessage(`Function "${flowItem.label}" removed from flow`);
    }));
    // Export flows
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.exportFlows', async () => {
        await storage.exportFlows();
        refreshAll(provider, codeLensProvider);
    }));
    // Import flows
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.importFlows', async () => {
        const count = await storage.importFlows();
        if (count > 0) {
            refreshAll(provider, codeLensProvider);
        }
    }));
    // Refresh flows
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.refreshFlows', () => {
        refreshAll(provider, codeLensProvider);
    }));
    // Go to function with highlight
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.goToFunction', async (functionData) => {
        if (!functionData) {
            return;
        }
        const uri = vscode.Uri.parse(functionData.uri);
        const doc = await vscode.workspace.openTextDocument(uri);
        const editor = await vscode.window.showTextDocument(doc);
        // Re-fetch symbols to get current position (in case file changed)
        const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri);
        // Find the function by name in current symbols
        const currentSymbol = findSymbolByName(symbols || [], functionData.name);
        let range;
        if (currentSymbol) {
            // Use fresh position from symbol provider
            range = currentSymbol.range;
        }
        else {
            // Fallback to stored position if symbol not found
            const startPos = new vscode.Position(functionData.range.start.line, functionData.range.start.character);
            const endPos = new vscode.Position(functionData.range.end.line, functionData.range.end.character);
            range = new vscode.Range(startPos, endPos);
        }
        // Move cursor to the start of the function
        editor.selection = new vscode.Selection(range.start, range.start);
        editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
        // Apply highlight decoration
        editor.setDecorations(highlightDecoration, [range]);
        // Remove highlight after 500ms
        setTimeout(() => {
            editor.setDecorations(highlightDecoration, []);
        }, 500);
    }));
    // Expand all flows
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.expandAll', async () => {
        const flows = await storage.getFlows();
        for (const flow of flows) {
            const flowItem = new types_1.FlowItem(flow.name, vscode.TreeItemCollapsibleState.Expanded, 'flow', flow.id);
            try {
                await treeView.reveal(flowItem, { expand: true });
            }
            catch {
                // Ignore errors if item can't be revealed
            }
        }
    }));
    // Quick add function at cursor to last used flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.quickAddFunction', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor');
            return;
        }
        // Get function at cursor
        const func = await (0, symbols_1.getFunctionAtCursor)(editor.document.uri, editor.selection.active);
        if (!func) {
            vscode.window.showWarningMessage('No function found at cursor position');
            return;
        }
        // Get last used flow or prompt to select one
        let flowId = await storage.getLastUsedFlow();
        const flows = await storage.getFlows();
        if (flows.length === 0) {
            vscode.window.showWarningMessage('No flows exist. Create a flow first.');
            return;
        }
        // Verify last used flow still exists
        if (flowId && !flows.find((f) => f.id === flowId)) {
            flowId = undefined;
        }
        // If no last used flow, prompt to select one
        if (!flowId) {
            const selected = await vscode.window.showQuickPick(flows.map((f) => ({
                label: f.name,
                description: `${f.functions.length} function(s)`,
                flowId: f.id,
            })), {
                placeHolder: 'Select a flow to add the function to',
            });
            if (!selected) {
                return;
            }
            flowId = selected.flowId;
        }
        const flow = flows.find((f) => f.id === flowId);
        const added = await storage.addFunctionToFlow(flowId, func);
        if (added) {
            refreshAll(provider, codeLensProvider);
            vscode.window.showInformationMessage(`"${func.name}" added to "${flow?.name}"`);
        }
        else {
            vscode.window.showWarningMessage(`"${func.name}" already exists in "${flow?.name}"`);
        }
    }));
    // Reveal function in flow (from CodeLens click)
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.revealInFlow', async (flowId, functionName) => {
        if (!flowId) {
            return;
        }
        const flow = await storage.getFlow(flowId);
        if (!flow) {
            return;
        }
        // Find the function in the flow
        const func = flow.functions.find((f) => f.name === functionName);
        if (!func) {
            return;
        }
        // Create a FlowItem for the function to reveal it in the tree
        const flowItem = new types_1.FlowItem(flow.name, vscode.TreeItemCollapsibleState.Expanded, 'flow', flow.id);
        const funcItem = new types_1.FlowItem(func.name, vscode.TreeItemCollapsibleState.None, 'function', func.id, flow.id, func);
        try {
            // First reveal and expand the flow
            await treeView.reveal(flowItem, { expand: true, focus: false });
            // Then reveal and select the function
            await treeView.reveal(funcItem, { select: true, focus: true });
        }
        catch {
            // Fallback: just show a message
            vscode.window.showInformationMessage(`"${functionName}" is in flow "${flow.name}"`);
        }
    }));
    // Export flow to markdown
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.exportFlowToMarkdown', async (flowItem) => {
        if (!flowItem || flowItem.itemType !== 'flow') {
            return;
        }
        const flow = await storage.getFlow(flowItem.itemId);
        if (!flow || flow.functions.length === 0) {
            vscode.window.showWarningMessage('Flow is empty');
            return;
        }
        let markdown = `# Flow: ${flow.name}\n\n`;
        for (let i = 0; i < flow.functions.length; i++) {
            const func = flow.functions[i];
            const uri = vscode.Uri.parse(func.uri);
            try {
                const doc = await vscode.workspace.openTextDocument(uri);
                const startLine = func.range.start.line;
                const endLine = func.range.end.line;
                // Extract function code
                const code = doc.getText(new vscode.Range(startLine, 0, endLine + 1, 0));
                // Get language ID for code fence
                const lang = doc.languageId;
                // Get relative file path
                const relativePath = vscode.workspace.asRelativePath(uri);
                markdown += `## ${i + 1}. ${func.name}\n`;
                markdown += `**File:** \`${relativePath}:${startLine + 1}\`\n\n`;
                markdown += `\`\`\`${lang}\n${code.trimEnd()}\n\`\`\`\n\n`;
            }
            catch {
                markdown += `## ${i + 1}. ${func.name}\n`;
                markdown += `*Could not read function code*\n\n`;
            }
        }
        // Show save dialog
        const defaultName = flow.name.toLowerCase().replace(/\s+/g, '-') + '.md';
        const saveUri = await vscode.window.showSaveDialog({
            defaultUri: vscode.Uri.file(defaultName),
            filters: { Markdown: ['md'] },
            saveLabel: 'Export Flow',
        });
        if (saveUri) {
            await vscode.workspace.fs.writeFile(saveUri, Buffer.from(markdown, 'utf-8'));
            vscode.window.showInformationMessage(`Flow exported to ${saveUri.fsPath}`);
        }
    }));
}
/**
 * Recursively find a symbol by name in the symbol tree
 */
function findSymbolByName(symbols, name) {
    for (const symbol of symbols) {
        if (symbol.name === name) {
            return symbol;
        }
        if (symbol.children && symbol.children.length > 0) {
            const found = findSymbolByName(symbol.children, name);
            if (found) {
                return found;
            }
        }
    }
    return undefined;
}
//# sourceMappingURL=index.js.map