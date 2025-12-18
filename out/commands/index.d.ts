import * as vscode from 'vscode';
import { FlowStorage } from '../storage/FlowStorage';
import { FlowsTreeProvider } from '../providers/FlowsTreeProvider';
import { FlowItem } from '../types';
/**
 * Register all extension commands
 */
export declare function registerCommands(context: vscode.ExtensionContext, storage: FlowStorage, provider: FlowsTreeProvider, treeView: vscode.TreeView<FlowItem>): void;
