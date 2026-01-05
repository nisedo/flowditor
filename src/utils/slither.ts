import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { FunctionData } from '../types';

/**
 * Represents a node in the Slither call graph
 */
export interface CallGraphNode {
  contract: string;
  function: string;
  fullName: string; // contract.function format
  visibility?: string;
  calledBy: string[];
  calls: string[];
}

/**
 * Represents an entry point detected by Slither
 */
export interface SlitherEntryPoint {
  contract: string;
  function: string;
  signature: string;
  visibility: string;
  modifiers: string[];
}

/**
 * Result of Slither analysis
 */
export interface SlitherAnalysisResult {
  success: boolean;
  error?: string;
  entryPoints: SlitherEntryPoint[];
  callGraph: Map<string, CallGraphNode>;
  contracts: string[];
}

/**
 * Check if Slither is installed and available
 */
export async function checkSlitherInstalled(): Promise<boolean> {
  return new Promise((resolve) => {
    cp.exec('slither --version', (error) => {
      resolve(!error);
    });
  });
}

/**
 * Run Slither analysis on a Solidity project
 */
export async function runSlitherAnalysis(
  workspacePath: string,
  targetPath?: string
): Promise<SlitherAnalysisResult> {
  const target = targetPath || workspacePath;

  // Check if slither is installed
  const isInstalled = await checkSlitherInstalled();
  if (!isInstalled) {
    return {
      success: false,
      error: 'Slither is not installed. Install with: pip install slither-analyzer',
      entryPoints: [],
      callGraph: new Map(),
      contracts: [],
    };
  }

  try {
    // Run entry-points printer
    const entryPoints = await runSlitherEntryPoints(target);

    // Run call-graph printer
    const callGraph = await runSlitherCallGraph(target, workspacePath);

    // Extract contract names from entry points
    const contracts = [...new Set(entryPoints.map((ep) => ep.contract))];

    return {
      success: true,
      entryPoints,
      callGraph,
      contracts,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error running Slither',
      entryPoints: [],
      callGraph: new Map(),
      contracts: [],
    };
  }
}

/**
 * Run Slither entry-points printer
 */
async function runSlitherEntryPoints(target: string): Promise<SlitherEntryPoint[]> {
  return new Promise((resolve, reject) => {
    cp.exec(
      `slither "${target}" --print entry-points 2>&1`,
      { maxBuffer: 10 * 1024 * 1024 },
      (error, stdout, stderr) => {
        // Slither may return non-zero even on success with findings
        const output = stdout || stderr || '';
        const entryPoints = parseEntryPointsOutput(output);
        resolve(entryPoints);
      }
    );
  });
}

/**
 * Strip ANSI color codes from string
 */
function stripAnsiCodes(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * Parse Slither entry-points output
 * Actual format from Slither:
 * Contract CollateralTracker (contracts/CollateralTracker.sol#38-1664)
 * +----------------------------------------------------------------+---------------------------+----------------+
 * | Function                                                       | Modifiers                 | Inherited From |
 * +----------------------------------------------------------------+---------------------------+----------------+
 * | initialize()                                                   |                           |                |
 * | transfer(address,uint256)                                      |                           |                |
 * +----------------------------------------------------------------+---------------------------+----------------+
 */
function parseEntryPointsOutput(output: string): SlitherEntryPoint[] {
  const entryPoints: SlitherEntryPoint[] = [];

  // Strip ANSI color codes first
  const cleanOutput = stripAnsiCodes(output);
  const lines = cleanOutput.split('\n');

  let currentContract = '';
  let inTable = false;
  let headerParsed = false;

  for (const line of lines) {
    // Match contract declaration - format: "Contract ContractName (path/to/file.sol#line-line)"
    const contractMatch = line.match(/^Contract\s+(\w+)\s*\(/);
    if (contractMatch) {
      currentContract = contractMatch[1];
      inTable = false;
      headerParsed = false;
      continue;
    }

    // Detect table borders
    if (line.includes('+--')) {
      inTable = true;
      continue;
    }

    // Skip header row - look for "Function" column header
    if (inTable && line.includes('Function') && line.includes('|')) {
      headerParsed = true;
      continue;
    }

    // Parse function row - all functions in entry-points output are already entry points
    if (inTable && headerParsed && line.includes('|') && currentContract) {
      const parts = line.split('|').map((p) => p.trim()).filter((p) => p);
      if (parts.length >= 1) {
        let functionName = parts[0];

        // Skip empty or invalid function names
        if (!functionName || functionName.startsWith('+') || functionName.startsWith('-')) {
          continue;
        }

        // Extract modifiers if present (second column)
        const modifiers = parts.length >= 2 ? parts[1].split(',').map(m => m.trim()).filter(m => m) : [];

        // Determine visibility - entry-points printer shows external/public functions
        // If "payable" is in modifiers, it's likely external
        // Otherwise assume external since these are state-changing entry points
        const visibility = modifiers.includes('payable') ? 'external' : 'external';

        entryPoints.push({
          contract: currentContract,
          function: functionName,
          signature: functionName.includes('(') ? functionName : `${functionName}()`,
          visibility,
          modifiers: modifiers.filter(m => m !== 'payable'),
        });
      }
    }
  }

  return entryPoints;
}

/**
 * Run Slither call-graph printer
 */
async function runSlitherCallGraph(
  target: string,
  workspacePath: string
): Promise<Map<string, CallGraphNode>> {
  return new Promise((resolve) => {
    // Create temp directory for DOT files
    const tempDir = path.join(workspacePath, '.slither-temp');

    cp.exec(
      `cd "${workspacePath}" && slither "${target}" --print call-graph 2>&1`,
      { maxBuffer: 10 * 1024 * 1024 },
      (error, stdout) => {
        // Look for generated DOT files
        const callGraph = new Map<string, CallGraphNode>();

        // Parse DOT files if they exist
        try {
          const dotFiles = findDotFiles(workspacePath);
          for (const dotFile of dotFiles) {
            const content = fs.readFileSync(dotFile, 'utf-8');
            const nodes = parseDotFile(content);
            for (const [key, node] of nodes) {
              callGraph.set(key, node);
            }
          }
        } catch {
          // If DOT files don't exist, try parsing from stdout
          const nodes = parseDotFromOutput(stdout);
          for (const [key, node] of nodes) {
            callGraph.set(key, node);
          }
        }

        resolve(callGraph);
      }
    );
  });
}

/**
 * Find DOT files generated by Slither
 */
function findDotFiles(workspacePath: string): string[] {
  const dotFiles: string[] = [];

  try {
    const files = fs.readdirSync(workspacePath);
    for (const file of files) {
      if (file.endsWith('.dot') && file.includes('call-graph')) {
        dotFiles.push(path.join(workspacePath, file));
      }
    }
  } catch {
    // Ignore errors
  }

  return dotFiles;
}

/**
 * Parse DOT file content into call graph nodes
 */
function parseDotFile(content: string): Map<string, CallGraphNode> {
  const nodes = new Map<string, CallGraphNode>();
  const lines = content.split('\n');

  // Parse node definitions and edges
  for (const line of lines) {
    // Match edge: "Contract.func1" -> "Contract.func2"
    const edgeMatch = line.match(/"([^"]+)"\s*->\s*"([^"]+)"/);
    if (edgeMatch) {
      const [, caller, callee] = edgeMatch;

      // Ensure caller node exists
      if (!nodes.has(caller)) {
        const [contract, func] = parseNodeName(caller);
        nodes.set(caller, {
          contract,
          function: func,
          fullName: caller,
          calledBy: [],
          calls: [],
        });
      }

      // Ensure callee node exists
      if (!nodes.has(callee)) {
        const [contract, func] = parseNodeName(callee);
        nodes.set(callee, {
          contract,
          function: func,
          fullName: callee,
          calledBy: [],
          calls: [],
        });
      }

      // Add relationship
      nodes.get(caller)!.calls.push(callee);
      nodes.get(callee)!.calledBy.push(caller);
    }

    // Match node definition with visibility
    const nodeMatch = line.match(/"([^"]+)"\s*\[.*label="([^"]*)".*\]/);
    if (nodeMatch) {
      const [, nodeName, label] = nodeMatch;
      if (!nodes.has(nodeName)) {
        const [contract, func] = parseNodeName(nodeName);
        nodes.set(nodeName, {
          contract,
          function: func,
          fullName: nodeName,
          calledBy: [],
          calls: [],
        });
      }

      // Extract visibility from label if present
      const visMatch = label.match(/\((external|public|internal|private)\)/);
      if (visMatch) {
        nodes.get(nodeName)!.visibility = visMatch[1];
      }
    }
  }

  return nodes;
}

/**
 * Parse node name into contract and function parts
 */
function parseNodeName(nodeName: string): [string, string] {
  const parts = nodeName.split('.');
  if (parts.length >= 2) {
    return [parts[0], parts.slice(1).join('.')];
  }
  return ['', nodeName];
}

/**
 * Parse DOT content from Slither stdout (fallback)
 */
function parseDotFromOutput(output: string): Map<string, CallGraphNode> {
  // Look for digraph sections in output
  const digraphMatch = output.match(/digraph\s*{([^}]*)}/s);
  if (digraphMatch) {
    return parseDotFile(`digraph { ${digraphMatch[1]} }`);
  }
  return new Map();
}

/**
 * Build flow from an entry point by traversing the call graph
 */
export function buildFlowFromEntryPoint(
  entryPoint: SlitherEntryPoint,
  callGraph: Map<string, CallGraphNode>,
  maxDepth: number = 10
): string[] {
  const fullName = `${entryPoint.contract}.${entryPoint.function}`;
  const visited = new Set<string>();
  const flowFunctions: string[] = [];

  function traverse(nodeName: string, depth: number): void {
    if (depth > maxDepth || visited.has(nodeName)) {
      return;
    }

    visited.add(nodeName);
    flowFunctions.push(nodeName);

    const node = callGraph.get(nodeName);
    if (node) {
      for (const callee of node.calls) {
        traverse(callee, depth + 1);
      }
    }
  }

  traverse(fullName, 0);
  return flowFunctions;
}

/**
 * Map Slither function names to FunctionData by finding symbols in source files
 */
export async function mapSlitherFunctionsToSource(
  functionNames: string[],
  workspaceUri: vscode.Uri
): Promise<FunctionData[]> {
  const functions: FunctionData[] = [];

  // Find all Solidity files in workspace
  const solFiles = await vscode.workspace.findFiles('**/*.sol', '**/node_modules/**');

  for (const funcName of functionNames) {
    const [contractName, functionName] = parseNodeName(funcName);

    // Search through Solidity files for the function
    for (const fileUri of solFiles) {
      const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
        'vscode.executeDocumentSymbolProvider',
        fileUri
      );

      if (!symbols) {
        continue;
      }

      // Find the contract symbol
      const contractSymbol = findSymbolByName(symbols, contractName);
      if (!contractSymbol) {
        continue;
      }

      // Find the function within the contract
      const funcSymbol = findSymbolByName(
        contractSymbol.children || [],
        functionName.split('(')[0] // Remove parameters if present
      );

      if (funcSymbol) {
        functions.push({
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          name: funcSymbol.name,
          uri: fileUri.toString(),
          range: {
            start: {
              line: funcSymbol.range.start.line,
              character: funcSymbol.range.start.character,
            },
            end: {
              line: funcSymbol.range.end.line,
              character: funcSymbol.range.end.character,
            },
          },
          containerName: contractName,
          kind: funcSymbol.kind,
        });
        break; // Found the function, move to next
      }
    }
  }

  return functions;
}

/**
 * Find symbol by name recursively
 */
function findSymbolByName(
  symbols: vscode.DocumentSymbol[],
  name: string
): vscode.DocumentSymbol | undefined {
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

/**
 * Clean up temporary Slither files
 */
export function cleanupSlitherFiles(workspacePath: string): void {
  try {
    const files = fs.readdirSync(workspacePath);
    for (const file of files) {
      if (file.endsWith('.dot')) {
        fs.unlinkSync(path.join(workspacePath, file));
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}
