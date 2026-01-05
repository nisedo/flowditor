import * as vscode from 'vscode';
import { FlowStorage } from '../storage/FlowStorage';
import { FlowsTreeProvider } from '../providers/FlowsTreeProvider';
import { FlowCodeLensProvider } from '../providers/FlowCodeLensProvider';
import { SlitherTreeProvider } from '../providers/SlitherTreeProvider';
import { FlowItem } from '../types';
/**
 * Register all extension commands
 */
export declare function registerCommands(context: vscode.ExtensionContext, storage: FlowStorage, provider: FlowsTreeProvider, treeView: vscode.TreeView<FlowItem>, codeLensProvider: FlowCodeLensProvider, slitherProvider?: SlitherTreeProvider): void;
