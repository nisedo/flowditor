import * as vscode from 'vscode';
import { FlowStorage } from './storage/FlowStorage';
import { FlowsTreeProvider } from './providers/FlowsTreeProvider';
import { FlowItem } from './types';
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

  // Register tree view
  const treeView = vscode.window.createTreeView<FlowItem>('flowditor.flowsView', {
    treeDataProvider: flowsProvider,
    showCollapseAll: true,
  });

  context.subscriptions.push(treeView);

  // Register all commands
  registerCommands(context, storage, flowsProvider, treeView);
}

/**
 * Extension deactivation
 */
export function deactivate(): void {
  console.log('Flowditor extension deactivated');
}
