# Changelog

All notable changes to the Flowditor extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Code Lens Integration** - See which flows a function belongs to directly in the editor
  - Annotations appear above functions that are part of any flow
  - Shows flow name(s) the function belongs to
  - Click to reveal the function in the Flowditor sidebar
  - Updates automatically when flows change

- **Slither Integration** - Automatically detect entry points and call flows in Solidity contracts
  - New "Slither Analysis" panel in the sidebar
  - Run Slither to detect all public/external entry points
  - View call chains from entry points to internal functions
  - Convert detected flows to manual flows for annotation
  - Batch convert all entry points from a contract
  - Source mapping to navigate directly to function definitions
  - Requires Slither (`pip install slither-analyzer`)

- **AI Analysis Prompt Generator** - Use AI to detect flows in any smart contract language
  - Generate prompts for Claude Code or Claude web to analyze your codebase
  - Supports scope files (`scope.txt` or `scope.md`) to limit analysis to specific files
  - Falls back to all code files when no scope file exists
  - Supports Solidity, Rust (Solana), FunC (TON), Move (Aptos/Sui), Cairo (StarkNet), Vyper
  - Copy to clipboard, save to file, or preview in editor

## [0.1.0] - 2024-12-18

### Added

- **Flow Management**
  - Create new flows from sidebar or Command Palette
  - Create flow from selected function
  - Rename and delete flows
  - Expand all / Collapse all flows in sidebar

- **Function Management**
  - Add functions to flows via symbol picker
  - Quick add function at cursor with `Cmd+Shift+A` / `Ctrl+Shift+A`
  - Remove functions from flows
  - Visible functions prioritized in picker (marked with eye icon)

- **Navigation**
  - Click function in sidebar to jump to its location
  - 500ms highlight on navigation for visibility
  - Line numbers update automatically when files change

- **Storage**
  - Flows stored in `.vscode/flowditor.json` (visible, shareable)
  - Export flows to JSON file
  - Import flows from JSON file

- **UI**
  - Dedicated sidebar panel with activity bar icon
  - Tree view with flows and nested functions
  - Context menus for flow and function management
  - File name and line number shown for each function

### Technical

- Symbol-based navigation (resilient to file changes)
- Groups symbol fetches by file URI for performance
- Filters to callable symbols only (Function, Method, Constructor)

---

## Version History Summary

| Version | Date | Highlights |
|---------|------|------------|
| 0.1.0 | 2024-12-18 | Initial release with core flow management features |

---

## Upgrade Notes

### 0.1.0

Initial release - no upgrade steps required.
