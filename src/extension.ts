import * as vscode from 'vscode';
import { FlowStorage } from './storage/FlowStorage';
import { FlowsTreeProvider } from './providers/FlowsTreeProvider';
import { FlowCodeLensProvider } from './providers/FlowCodeLensProvider';
import { SlitherTreeProvider } from './providers/SlitherTreeProvider';
import { FlowItem, SlitherFlowItem } from './types';
import { registerCommands } from './commands';

/**
 * Extension activation
 */
export function activate(context: vscode.ExtensionContext): void {
  console.log('Flowditor extension activated');

  // Initialize storage
  const storage = new FlowStorage(context);

  // Initialize tree provider
  const flowsProvider = new FlowsTreeProvider(storage);

  // Initialize code lens provider
  const codeLensProvider = new FlowCodeLensProvider(storage);

  // Initialize Slither tree provider
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  const slitherProvider = new SlitherTreeProvider(workspaceFolder?.uri);

  // Register tree view for manual flows
  const treeView = vscode.window.createTreeView<FlowItem>('flowditor.flowsView', {
    treeDataProvider: flowsProvider,
    showCollapseAll: true,
  });

  context.subscriptions.push(treeView);

  // Register tree view for Slither-detected flows
  const slitherTreeView = vscode.window.createTreeView<SlitherFlowItem>('flowditor.slitherView', {
    treeDataProvider: slitherProvider,
    showCollapseAll: true,
  });

  context.subscriptions.push(slitherTreeView);

  // Register code lens provider for all file types
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider({ scheme: 'file' }, codeLensProvider)
  );

  // Register all commands
  registerCommands(context, storage, flowsProvider, treeView, codeLensProvider, slitherProvider);
}

/**
 * Extension deactivation
 */
export function deactivate(): void {
  console.log('Flowditor extension deactivated');
}
