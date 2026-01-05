import * as vscode from 'vscode';
import { FlowStorage } from './storage/FlowStorage';
import { FlowsTreeProvider } from './providers/FlowsTreeProvider';
import { FlowCodeLensProvider } from './providers/FlowCodeLensProvider';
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

  // Initialize code lens provider
  const codeLensProvider = new FlowCodeLensProvider(storage);

  // Register tree view with drag-and-drop support
  const treeView = vscode.window.createTreeView<FlowItem>('flowditor.flowsView', {
    treeDataProvider: flowsProvider,
    showCollapseAll: true,
    dragAndDropController: flowsProvider,
    canSelectMany: false,
  });

  context.subscriptions.push(treeView);

  // Register code lens provider for all file types
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider({ scheme: 'file' }, codeLensProvider)
  );

  // Register all commands
  registerCommands(context, storage, flowsProvider, treeView, codeLensProvider);
}

/**
 * Extension deactivation
 */
export function deactivate(): void {
  console.log('Flowditor extension deactivated');
}
