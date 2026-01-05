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
exports.checkSlitherInstalled = checkSlitherInstalled;
exports.runSlitherAnalysis = runSlitherAnalysis;
exports.buildFlowFromEntryPoint = buildFlowFromEntryPoint;
exports.mapSlitherFunctionsToSource = mapSlitherFunctionsToSource;
exports.cleanupSlitherFiles = cleanupSlitherFiles;
const vscode = __importStar(require("vscode"));
const cp = __importStar(require("child_process"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
/**
 * Check if Slither is installed and available
 */
async function checkSlitherInstalled() {
    return new Promise((resolve) => {
        cp.exec('slither --version', (error) => {
            resolve(!error);
        });
    });
}
/**
 * Run Slither analysis on a Solidity project
 */
async function runSlitherAnalysis(workspacePath, targetPath) {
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
    }
    catch (error) {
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
async function runSlitherEntryPoints(target) {
    return new Promise((resolve, reject) => {
        cp.exec(`slither "${target}" --print entry-points 2>&1`, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            // Slither may return non-zero even on success with findings
            const output = stdout || stderr || '';
            const entryPoints = parseEntryPointsOutput(output);
            resolve(entryPoints);
        });
    });
}
/**
 * Strip ANSI color codes from string
 */
function stripAnsiCodes(str) {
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
function parseEntryPointsOutput(output) {
    const entryPoints = [];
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
async function runSlitherCallGraph(target, workspacePath) {
    return new Promise((resolve) => {
        // Create temp directory for DOT files
        const tempDir = path.join(workspacePath, '.slither-temp');
        cp.exec(`cd "${workspacePath}" && slither "${target}" --print call-graph 2>&1`, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout) => {
            // Look for generated DOT files
            const callGraph = new Map();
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
            }
            catch {
                // If DOT files don't exist, try parsing from stdout
                const nodes = parseDotFromOutput(stdout);
                for (const [key, node] of nodes) {
                    callGraph.set(key, node);
                }
            }
            resolve(callGraph);
        });
    });
}
/**
 * Find DOT files generated by Slither
 */
function findDotFiles(workspacePath) {
    const dotFiles = [];
    try {
        const files = fs.readdirSync(workspacePath);
        for (const file of files) {
            if (file.endsWith('.dot') && file.includes('call-graph')) {
                dotFiles.push(path.join(workspacePath, file));
            }
        }
    }
    catch {
        // Ignore errors
    }
    return dotFiles;
}
/**
 * Parse DOT file content into call graph nodes
 */
function parseDotFile(content) {
    const nodes = new Map();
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
            nodes.get(caller).calls.push(callee);
            nodes.get(callee).calledBy.push(caller);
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
                nodes.get(nodeName).visibility = visMatch[1];
            }
        }
    }
    return nodes;
}
/**
 * Parse node name into contract and function parts
 */
function parseNodeName(nodeName) {
    const parts = nodeName.split('.');
    if (parts.length >= 2) {
        return [parts[0], parts.slice(1).join('.')];
    }
    return ['', nodeName];
}
/**
 * Parse DOT content from Slither stdout (fallback)
 */
function parseDotFromOutput(output) {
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
function buildFlowFromEntryPoint(entryPoint, callGraph, maxDepth = 10) {
    const fullName = `${entryPoint.contract}.${entryPoint.function}`;
    const visited = new Set();
    const flowFunctions = [];
    function traverse(nodeName, depth) {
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
async function mapSlitherFunctionsToSource(functionNames, workspaceUri) {
    const functions = [];
    // Find all Solidity files in workspace
    const solFiles = await vscode.workspace.findFiles('**/*.sol', '**/node_modules/**');
    for (const funcName of functionNames) {
        const [contractName, functionName] = parseNodeName(funcName);
        // Search through Solidity files for the function
        for (const fileUri of solFiles) {
            const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', fileUri);
            if (!symbols) {
                continue;
            }
            // Find the contract symbol
            const contractSymbol = findSymbolByName(symbols, contractName);
            if (!contractSymbol) {
                continue;
            }
            // Find the function within the contract
            const funcSymbol = findSymbolByName(contractSymbol.children || [], functionName.split('(')[0] // Remove parameters if present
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
/**
 * Clean up temporary Slither files
 */
function cleanupSlitherFiles(workspacePath) {
    try {
        const files = fs.readdirSync(workspacePath);
        for (const file of files) {
            if (file.endsWith('.dot')) {
                fs.unlinkSync(path.join(workspacePath, file));
            }
        }
    }
    catch {
        // Ignore cleanup errors
    }
}
//# sourceMappingURL=slither.js.map