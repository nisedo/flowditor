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
const path = __importStar(require("path"));
const types_1 = require("../types");
const symbols_1 = require("../utils/symbols");
const slither_1 = require("../utils/slither");
const aiPrompt_1 = require("../utils/aiPrompt");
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
function registerCommands(context, storage, provider, treeView, codeLensProvider, slitherProvider) {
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
    // ========== SLITHER COMMANDS ==========
    // Run Slither analysis
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.runSlitherAnalysis', async () => {
        if (!slitherProvider) {
            vscode.window.showErrorMessage('Slither provider not initialized');
            return;
        }
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }
        // Check if Slither is installed
        const isInstalled = await (0, slither_1.checkSlitherInstalled)();
        if (!isInstalled) {
            const install = await vscode.window.showErrorMessage('Slither is not installed. Install it with: pip install slither-analyzer', 'Copy Command');
            if (install === 'Copy Command') {
                await vscode.env.clipboard.writeText('pip install slither-analyzer');
                vscode.window.showInformationMessage('Command copied to clipboard');
            }
            return;
        }
        // Ask user to select target (workspace or specific file)
        const target = await vscode.window.showQuickPick([
            { label: 'Analyze Entire Workspace', value: 'workspace' },
            { label: 'Analyze Specific Contract', value: 'file' },
        ], { placeHolder: 'Select analysis target' });
        if (!target) {
            return;
        }
        let targetPath = workspaceFolder.uri.fsPath;
        if (target.value === 'file') {
            // Let user select a Solidity file
            const files = await vscode.window.showOpenDialog({
                canSelectFiles: true,
                canSelectFolders: false,
                canSelectMany: false,
                filters: { 'Solidity Files': ['sol'] },
                defaultUri: workspaceFolder.uri,
            });
            if (!files || files.length === 0) {
                return;
            }
            targetPath = files[0].fsPath;
        }
        // Show progress
        slitherProvider.setAnalyzing(true);
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Running Slither Analysis',
            cancellable: false,
        }, async (progress) => {
            progress.report({ message: 'Detecting entry points and call graphs...' });
            const result = await (0, slither_1.runSlitherAnalysis)(workspaceFolder.uri.fsPath, targetPath);
            slitherProvider.setAnalyzing(false);
            slitherProvider.setAnalysisResult(result);
            if (result.success) {
                vscode.window.showInformationMessage(`Slither analysis complete: Found ${result.entryPoints.length} entry points in ${result.contracts.length} contracts`);
                // Clean up DOT files
                (0, slither_1.cleanupSlitherFiles)(workspaceFolder.uri.fsPath);
            }
            else {
                vscode.window.showErrorMessage(`Slither analysis failed: ${result.error}`);
            }
        });
    }));
    // Clear Slither analysis
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.clearSlitherAnalysis', () => {
        if (slitherProvider) {
            slitherProvider.clearAnalysis();
            vscode.window.showInformationMessage('Slither analysis cleared');
        }
    }));
    // Convert Slither entry point to manual flow
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.convertSlitherToFlow', async (slitherItem) => {
        if (!slitherProvider) {
            vscode.window.showErrorMessage('Slither provider not initialized');
            return;
        }
        if (!slitherItem || slitherItem.itemType !== 'entry-point' || !slitherItem.entryPointData) {
            vscode.window.showWarningMessage('Select an entry point to convert');
            return;
        }
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }
        const entryPoint = slitherItem.entryPointData;
        // Build the flow
        const entryPointObj = {
            contract: entryPoint.contract,
            function: entryPoint.function,
            signature: `${entryPoint.function}()`,
            visibility: entryPoint.visibility,
            modifiers: [],
        };
        const functionNames = (0, slither_1.buildFlowFromEntryPoint)(entryPointObj, slitherProvider.getCallGraph());
        // Map to source
        const functions = await (0, slither_1.mapSlitherFunctionsToSource)(functionNames, workspaceFolder.uri);
        // Prompt for flow name
        const flowName = await vscode.window.showInputBox({
            placeHolder: 'Enter flow name',
            prompt: 'Create flow from Slither entry point',
            value: `${entryPoint.contract}.${entryPoint.function}`,
            validateInput: (value) => {
                if (!value || value.trim().length === 0) {
                    return 'Flow name cannot be empty';
                }
                return null;
            },
        });
        if (!flowName) {
            return;
        }
        // Create the flow
        const flow = await storage.createFlow(flowName.trim());
        // Add all functions to the flow
        for (const func of functions) {
            await storage.addFunctionToFlow(flow.id, func);
        }
        refreshAll(provider, codeLensProvider);
        vscode.window.showInformationMessage(`Flow "${flowName}" created with ${functions.length} functions`);
    }));
    // Convert all Slither entry points for a contract to flows
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.convertAllSlitherToFlows', async (slitherItem) => {
        if (!slitherProvider) {
            vscode.window.showErrorMessage('Slither provider not initialized');
            return;
        }
        if (!slitherItem || slitherItem.itemType !== 'contract') {
            vscode.window.showWarningMessage('Select a contract to convert all entry points');
            return;
        }
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }
        const contractName = slitherItem.label;
        const entryPoints = slitherProvider.getEntryPoints().filter((ep) => ep.contract === contractName);
        if (entryPoints.length === 0) {
            vscode.window.showWarningMessage('No entry points found for this contract');
            return;
        }
        const confirm = await vscode.window.showQuickPick(['Yes', 'No'], {
            placeHolder: `Create ${entryPoints.length} flows from ${contractName} entry points?`,
        });
        if (confirm !== 'Yes') {
            return;
        }
        let createdCount = 0;
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Creating flows from Slither analysis',
            cancellable: false,
        }, async (progress) => {
            for (let i = 0; i < entryPoints.length; i++) {
                const ep = entryPoints[i];
                progress.report({
                    message: `Creating flow for ${ep.function}...`,
                    increment: (100 / entryPoints.length),
                });
                const functionNames = (0, slither_1.buildFlowFromEntryPoint)(ep, slitherProvider.getCallGraph());
                const functions = await (0, slither_1.mapSlitherFunctionsToSource)(functionNames, workspaceFolder.uri);
                const flowName = `${ep.contract}.${ep.function}`;
                const flow = await storage.createFlow(flowName);
                for (const func of functions) {
                    await storage.addFunctionToFlow(flow.id, func);
                }
                createdCount++;
            }
        });
        refreshAll(provider, codeLensProvider);
        vscode.window.showInformationMessage(`Created ${createdCount} flows from ${contractName} entry points`);
    }));
    // Refresh Slither tree
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.refreshSlither', () => {
        if (slitherProvider) {
            slitherProvider.refresh();
        }
    }));
    // ========== AI ANALYSIS COMMANDS ==========
    // Generate AI analysis prompt
    context.subscriptions.push(vscode.commands.registerCommand('flowditor.generateAIPrompt', async () => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }
        const workspacePath = workspaceFolder.uri.fsPath;
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Generating AI Analysis Prompt',
            cancellable: false,
        }, async (progress) => {
            progress.report({ message: 'Scanning for scope file...' });
            // Get files for analysis
            const { files, scopeFile, usedScope } = await (0, aiPrompt_1.getFilesForAnalysis)(workspacePath);
            if (files.length === 0) {
                vscode.window.showWarningMessage('No code files found. Add files to scope.txt or ensure code files exist in the workspace.');
                return;
            }
            progress.report({ message: `Found ${files.length} files, generating prompt...` });
            // Generate the prompt
            const prompt = (0, aiPrompt_1.generateAIAnalysisPrompt)(workspacePath, files, scopeFile);
            const tokenEstimate = (0, aiPrompt_1.estimateTokenCount)(prompt);
            // Ask user what to do with the prompt
            const action = await vscode.window.showQuickPick([
                { label: '$(clippy) Copy to Clipboard', value: 'clipboard' },
                { label: '$(file) Save to File', value: 'file' },
                { label: '$(eye) Preview in Editor', value: 'preview' },
            ], {
                placeHolder: `Generated prompt (~${Math.round(tokenEstimate / 1000)}k tokens) from ${files.length} files${usedScope ? ` (from ${scopeFile})` : ' (all code files)'}`,
            });
            if (!action) {
                return;
            }
            switch (action.value) {
                case 'clipboard':
                    await vscode.env.clipboard.writeText(prompt);
                    vscode.window.showInformationMessage(`Prompt copied to clipboard (~${Math.round(tokenEstimate / 1000)}k tokens). Paste it into Claude Code or Claude web.`);
                    break;
                case 'file': {
                    const saveUri = await vscode.window.showSaveDialog({
                        defaultUri: vscode.Uri.file(path.join(workspacePath, 'flowditor-ai-prompt.md')),
                        filters: { 'Markdown': ['md'], 'Text': ['txt'] },
                    });
                    if (saveUri) {
                        await vscode.workspace.fs.writeFile(saveUri, Buffer.from(prompt, 'utf-8'));
                        vscode.window.showInformationMessage(`Prompt saved to ${saveUri.fsPath}`);
                    }
                    break;
                }
                case 'preview': {
                    const doc = await vscode.workspace.openTextDocument({
                        content: prompt,
                        language: 'markdown',
                    });
                    await vscode.window.showTextDocument(doc, { preview: true });
                    break;
                }
            }
        });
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