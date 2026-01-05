# Claude Instructions for Flowditor

## Critical Rules

### 1. Commit Every Change
**ALWAYS create a new git commit after completing each feature, fix, or change.** This allows easy reverting if needed.
- One commit per logical change (don't bundle unrelated changes)
- Use descriptive commit messages following conventional commits (e.g., `feat:`, `fix:`, `refactor:`)
- Commit AFTER updating documentation and verifying the build compiles

### 2. Update Documentation
**ALWAYS update the documentation when making any changes to the codebase.** This includes:
- README.md - User-facing documentation
- CHANGELOG.md - Version history (add to [Unreleased] section)
- This CLAUDE.md file - Development instructions
- ideas.md - Feature tracking (mark as completed if from ideas list)

Documentation must be 100% accurate and reflect the current state of the code.

## Project Overview

Flowditor is a VSCode extension for security auditors to create and manage "flows" - named collections of functions representing execution paths or logical groupings in a codebase.

## Architecture

```
flowditor/
├── src/
│   ├── extension.ts           # Main entry point, activates extension
│   ├── types.ts               # TypeScript interfaces (FlowData, FunctionData, FlowItem, SlitherFlowItem)
│   ├── storage/
│   │   └── FlowStorage.ts     # Persistence layer (.vscode/flowditor.json)
│   ├── providers/
│   │   ├── FlowsTreeProvider.ts    # TreeView data provider for manual flows
│   │   ├── FlowCodeLensProvider.ts # CodeLens provider for in-editor annotations
│   │   └── SlitherTreeProvider.ts  # TreeView data provider for Slither-detected flows
│   ├── commands/
│   │   └── index.ts           # All command implementations (including Slither commands)
│   └── utils/
│       ├── symbols.ts         # Symbol provider utilities
│       ├── slither.ts         # Slither integration (run analysis, parse output, map to source)
│       └── aiPrompt.ts        # AI prompt generation for flow detection
├── resources/
│   └── flowditor-icon.svg     # Activity bar icon
├── package.json               # Extension manifest
└── tsconfig.json              # TypeScript config
```

## Key Components

### FlowStorage (`src/storage/FlowStorage.ts`)
- Reads/writes flows to `.vscode/flowditor.json`
- Tracks last used flow in workspaceState (for quick add feature)
- Handles export/import to external JSON files

### FlowsTreeProvider (`src/providers/FlowsTreeProvider.ts`)
- Implements `TreeDataProvider<FlowItem>`
- Fetches fresh symbol positions when building tree (handles file changes)
- Groups functions by file URI to minimize symbol provider calls

### FlowCodeLensProvider (`src/providers/FlowCodeLensProvider.ts`)
- Implements `CodeLensProvider` to show flow membership in editor
- Displays clickable annotations above functions that belong to flows
- Builds function-to-flow index for efficient lookup
- Refreshes when flows change via `refresh()` method

### Commands (`src/commands/index.ts`)
- `createFlow` - Create new empty flow
- `createFlowFromFunction` - Create flow with initial function
- `addFunctionToFlow` - Add function via picker
- `quickAddFunction` - Add function at cursor to last used flow
- `renameFlow`, `deleteFlow`, `removeFunction` - Management
- `goToFunction` - Navigate with 500ms highlight
- `expandAll` - Expand all flows in tree
- `exportFlows`, `importFlows` - JSON export/import

### Symbol Utilities (`src/utils/symbols.ts`)
- `showFunctionPicker()` - QuickPick with visible functions prioritized
- `getFunctionAtCursor()` - Get function containing cursor position
- Filters to callable symbols only (Function, Method, Constructor)

### SlitherTreeProvider (`src/providers/SlitherTreeProvider.ts`)
- Implements `TreeDataProvider<SlitherFlowItem>` for auto-detected flows
- Displays contracts → entry points → call chain hierarchy
- Caches flow data to avoid re-analyzing on tree expansion
- Provides methods to convert Slither flows to manual flows

### Slither Utilities (`src/utils/slither.ts`)
- `checkSlitherInstalled()` - Verify Slither is available
- `runSlitherAnalysis()` - Execute Slither entry-points and call-graph printers
- `parseEntryPointsOutput()` - Parse Slither entry-points text output
- `parseDotFile()` - Parse call-graph DOT file format
- `buildFlowFromEntryPoint()` - Traverse call graph to build function list
- `mapSlitherFunctionsToSource()` - Map Slither function names to VSCode DocumentSymbols

### AI Prompt Utilities (`src/utils/aiPrompt.ts`)
- `findScopeFile()` - Look for scope.txt or scope.md in workspace root
- `findAllCodeFiles()` - Find all code files when no scope file exists
- `generateAIAnalysisPrompt()` - Generate the AI prompt with code and instructions
- `getFilesForAnalysis()` - Get files based on scope file or all code files
- `estimateTokenCount()` - Rough token estimate for the generated prompt

## Data Types

### FlowData
```typescript
interface FlowData {
  id: string;
  name: string;
  functions: FunctionData[];
  createdAt: number;
  updatedAt: number;
}
```

### FunctionData
```typescript
interface FunctionData {
  id: string;
  name: string;
  uri: string;           // File URI as string
  range: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  };
  kind: SymbolKind;
}
```

### FlowItem
- Extends `vscode.TreeItem`
- Has `itemType`: 'flow' | 'function'
- Functions have navigation command attached

### SlitherFlowItem
- Extends `vscode.TreeItem`
- Has `itemType`: 'contract' | 'entry-point' | 'function'
- Entry points store contract/function/visibility metadata
- Functions have navigation command attached (same as FlowItem)

### SlitherEntryPoint
```typescript
interface SlitherEntryPoint {
  contract: string;
  function: string;
  signature: string;
  visibility: string;     // 'external' | 'public'
  modifiers: string[];
}
```

### CallGraphNode
```typescript
interface CallGraphNode {
  contract: string;
  function: string;
  fullName: string;       // contract.function format
  visibility?: string;
  calledBy: string[];
  calls: string[];
}
```

## Commands Reference

### Flow Commands

| Command ID | Description |
|------------|-------------|
| `flowditor.createFlow` | Create new flow |
| `flowditor.createFlowFromFunction` | Create flow from function |
| `flowditor.addFunctionToFlow` | Add function via picker |
| `flowditor.quickAddFunction` | Add function at cursor |
| `flowditor.deleteFlow` | Delete a flow |
| `flowditor.renameFlow` | Rename a flow |
| `flowditor.removeFunction` | Remove function from flow |
| `flowditor.goToFunction` | Navigate to function |
| `flowditor.exportFlows` | Export to JSON file |
| `flowditor.importFlows` | Import from JSON file |
| `flowditor.refreshFlows` | Refresh tree view |
| `flowditor.expandAll` | Expand all flows |
| `flowditor.revealInFlow` | Reveal function in sidebar (from CodeLens) |

### Slither Commands

| Command ID | Description |
|------------|-------------|
| `flowditor.runSlitherAnalysis` | Run Slither to detect entry points and call graphs |
| `flowditor.clearSlitherAnalysis` | Clear the current Slither analysis |
| `flowditor.convertSlitherToFlow` | Convert a Slither entry point to a manual flow |
| `flowditor.convertAllSlitherToFlows` | Convert all entry points from a contract to flows |
| `flowditor.refreshSlither` | Refresh the Slither tree view |

### AI Analysis Commands

| Command ID | Description |
|------------|-------------|
| `flowditor.generateAIPrompt` | Generate AI analysis prompt for flow detection |

## Keybindings

| Key | Command |
|-----|---------|
| `Cmd+Shift+A` (Mac) / `Ctrl+Shift+A` (Win/Linux) | Quick Add Function |

## Development

### Build
```bash
npm run compile    # Compile TypeScript
npm run watch      # Watch mode
npm run lint       # Run ESLint
```

### Debug
1. Press `F5` in VSCode to launch Extension Development Host
2. Set breakpoints in TypeScript files
3. Use Debug Console for output

### Adding a New Command

1. Add command definition to `package.json` under `contributes.commands`
2. Add menu entries if needed under `contributes.menus`
3. Register handler in `src/commands/index.ts`
4. Run `npm run compile` to verify build
5. **Update README.md with the new command**
6. **Update CHANGELOG.md** (add to [Unreleased] section)
7. **Commit the changes**

### Adding a New Feature

1. Plan the implementation
2. Implement the feature
3. Run `npm run compile` to verify build
4. Test thoroughly
5. **Update README.md**
6. **Update CHANGELOG.md** (add to [Unreleased] section)
7. **Update ideas.md** (mark as completed if from ideas list)
8. **Update this CLAUDE.md if architecture changes**
9. **Commit the changes** with a descriptive message (e.g., `feat: Add <feature name>`)

## Storage Location

- **Flows**: `.vscode/flowditor.json` (visible file, can be committed to git)
- **Last used flow**: VSCode workspaceState (temporary preference)

## Testing Checklist

When making changes, verify:
- [ ] Extension compiles without errors (`npm run compile`)
- [ ] New flows can be created
- [ ] Functions can be added via picker
- [ ] Quick add works (Cmd+Shift+A)
- [ ] Navigation works and highlights function
- [ ] Line numbers update when file changes
- [ ] Export/import works
- [ ] Tree view refreshes correctly
- [ ] CodeLens annotations appear above functions in flows
- [ ] Clicking CodeLens reveals function in sidebar

### Slither Integration Testing
- [ ] Slither analysis runs on Solidity projects
- [ ] Entry points are detected and displayed by contract
- [ ] Call chains are shown when expanding entry points
- [ ] "Convert to Flow" creates a manual flow with correct functions
- [ ] "Convert All Entry Points" batch-creates flows
- [ ] Functions in Slither view navigate to source code

### AI Prompt Testing
- [ ] Scope file (scope.txt/scope.md) is detected and parsed
- [ ] Files listed in scope are included in prompt
- [ ] Falls back to all code files when no scope file exists
- [ ] Prompt can be copied to clipboard
- [ ] Prompt can be saved to file
- [ ] Prompt can be previewed in editor

## Common Patterns

### Refreshing Tree and CodeLens
```typescript
// Use refreshAll helper in commands/index.ts
refreshAll(provider, codeLensProvider);

// Or individually:
provider.refresh();         // Refreshes tree view
codeLensProvider.refresh(); // Refreshes CodeLens annotations
```

### Getting Current Symbols
```typescript
const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
  'vscode.executeDocumentSymbolProvider',
  uri
);
```

### Showing Messages
```typescript
vscode.window.showInformationMessage('Success message');
vscode.window.showWarningMessage('Warning message');
vscode.window.showErrorMessage('Error message');
```

## Feature Ideas

See `ideas.md` for planned features. When implementing:
1. Check the box in ideas.md
2. Update README.md
3. Update CHANGELOG.md (add to [Unreleased] section)
4. Update this file if needed

## Releasing a New Version

1. Move [Unreleased] changes to a new version section in CHANGELOG.md
2. Update version in `package.json`
3. Update Release Notes in README.md
4. Run `npm run compile` to verify build
5. Create git tag: `git tag v0.x.x`
6. Publish to marketplace: `vsce publish`
