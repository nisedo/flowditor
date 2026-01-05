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
exports.findScopeFile = findScopeFile;
exports.findAllCodeFiles = findAllCodeFiles;
exports.generateAIAnalysisPrompt = generateAIAnalysisPrompt;
exports.estimateTokenCount = estimateTokenCount;
exports.getFilesForAnalysis = getFilesForAnalysis;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
/**
 * Scope file names to look for (case insensitive)
 */
const SCOPE_FILE_NAMES = ['scope.txt', 'scope.md', 'SCOPE.txt', 'SCOPE.md', 'Scope.txt', 'Scope.md'];
/**
 * File extensions to include in analysis
 */
const CODE_EXTENSIONS = [
    // Solidity
    '.sol',
    // Rust (Solana, etc.)
    '.rs',
    // FunC (TON)
    '.fc', '.func',
    // Move (Aptos, Sui)
    '.move',
    // Cairo (StarkNet)
    '.cairo',
    // Vyper
    '.vy',
    // General purpose (for context)
    '.ts', '.js', '.py',
];
/**
 * Directories to exclude from analysis
 */
const EXCLUDE_DIRS = [
    'node_modules',
    '.git',
    'target',
    'build',
    'out',
    'dist',
    '.vscode',
    'artifacts',
    'cache',
    'coverage',
    'typechain',
    'typechain-types',
];
/**
 * Find and parse scope file in workspace root
 */
function findScopeFile(workspacePath) {
    for (const fileName of SCOPE_FILE_NAMES) {
        const filePath = path.join(workspacePath, fileName);
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf-8');
            const files = parseScopeFile(content, workspacePath);
            return {
                found: true,
                scopeFile: fileName,
                files,
            };
        }
    }
    return {
        found: false,
        files: [],
    };
}
/**
 * Parse scope file content to extract file paths
 */
function parseScopeFile(content, workspacePath) {
    const files = [];
    const lines = content.split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        // Skip empty lines and comments
        if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
            continue;
        }
        // Skip markdown headers and list markers, but keep the path
        let filePath = trimmed;
        if (filePath.startsWith('-') || filePath.startsWith('*')) {
            filePath = filePath.substring(1).trim();
        }
        if (filePath.startsWith('[') && filePath.includes(']')) {
            // Handle markdown links like [file.sol](path/to/file.sol)
            const match = filePath.match(/\[.*?\]\((.*?)\)/);
            if (match) {
                filePath = match[1];
            }
        }
        // Remove backticks if present
        filePath = filePath.replace(/`/g, '');
        // Skip if it doesn't look like a file path
        if (!filePath || filePath.startsWith('#') || !filePath.includes('.')) {
            continue;
        }
        // Resolve to absolute path
        const absolutePath = path.isAbsolute(filePath)
            ? filePath
            : path.join(workspacePath, filePath);
        // Check if file exists
        if (fs.existsSync(absolutePath)) {
            files.push(absolutePath);
        }
        else {
            // Try with common source directories
            const altPaths = [
                path.join(workspacePath, 'src', filePath),
                path.join(workspacePath, 'contracts', filePath),
                path.join(workspacePath, 'programs', filePath),
            ];
            for (const altPath of altPaths) {
                if (fs.existsSync(altPath)) {
                    files.push(altPath);
                    break;
                }
            }
        }
    }
    return files;
}
/**
 * Find all code files in workspace (when no scope file exists)
 */
function findAllCodeFiles(workspacePath) {
    const files = [];
    function walkDir(dir) {
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    // Skip excluded directories
                    if (!EXCLUDE_DIRS.includes(entry.name)) {
                        walkDir(fullPath);
                    }
                }
                else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    if (CODE_EXTENSIONS.includes(ext)) {
                        files.push(fullPath);
                    }
                }
            }
        }
        catch {
            // Ignore permission errors
        }
    }
    walkDir(workspacePath);
    return files;
}
/**
 * Read file content with size limit
 */
function readFileWithLimit(filePath, maxSize = 100000) {
    try {
        const stats = fs.statSync(filePath);
        if (stats.size > maxSize) {
            const content = fs.readFileSync(filePath, 'utf-8').substring(0, maxSize);
            return content + '\n\n// ... (file truncated due to size)';
        }
        return fs.readFileSync(filePath, 'utf-8');
    }
    catch {
        return '// Error reading file';
    }
}
/**
 * Generate the AI analysis prompt
 */
function generateAIAnalysisPrompt(workspacePath, files, scopeFileName) {
    const projectName = path.basename(workspacePath);
    let prompt = `# Flow Analysis Request for ${projectName}

You are analyzing a smart contract codebase to identify execution flows for security auditing.

## Task

Analyze the following code files and generate a \`flowditor.json\` file that captures:

1. **Entry Points**: All public/external functions that can be called by users
2. **Call Chains**: For each entry point, trace all internal functions it calls
3. **Attack Surfaces**: Group related functions by security concern (e.g., "Token Transfer Flow", "Access Control", "State Changes")

## Instructions

1. Identify all entry points (public/external functions in smart contracts)
2. For each entry point, trace the call graph to find all internal functions
3. Create meaningful flow names that describe the functionality
4. Include the exact function names, file paths, and line numbers
5. Output ONLY the JSON - no explanations before or after

## Expected Output Format

\`\`\`json
{
  "version": "1.0.0",
  "flows": [
    {
      "id": "unique-id-1",
      "name": "Descriptive Flow Name",
      "functions": [
        {
          "id": "func-unique-id",
          "name": "functionName",
          "uri": "file:///absolute/path/to/file.sol",
          "range": {
            "start": { "line": 10, "character": 0 },
            "end": { "line": 25, "character": 1 }
          },
          "containerName": "ContractName",
          "kind": 12
        }
      ],
      "createdAt": ${Date.now()},
      "updatedAt": ${Date.now()}
    }
  ]
}
\`\`\`

**Symbol Kind Reference:**
- 12 = Function
- 6 = Method
- 9 = Constructor
- 5 = Class/Contract

`;
    if (scopeFileName) {
        prompt += `## Scope

Files defined in \`${scopeFileName}\`:

`;
    }
    else {
        prompt += `## Files

All code files in the project:

`;
    }
    // Add file contents
    for (const filePath of files) {
        const relativePath = path.relative(workspacePath, filePath);
        const content = readFileWithLimit(filePath);
        const ext = path.extname(filePath).toLowerCase();
        // Determine language for syntax highlighting
        let lang = '';
        if (ext === '.sol')
            lang = 'solidity';
        else if (ext === '.rs')
            lang = 'rust';
        else if (['.fc', '.func'].includes(ext))
            lang = 'func';
        else if (ext === '.move')
            lang = 'move';
        else if (ext === '.cairo')
            lang = 'cairo';
        else if (ext === '.vy')
            lang = 'vyper';
        else if (ext === '.ts')
            lang = 'typescript';
        else if (ext === '.js')
            lang = 'javascript';
        else if (ext === '.py')
            lang = 'python';
        prompt += `### ${relativePath}

\`\`\`${lang}
${content}
\`\`\`

`;
    }
    prompt += `## Response

Generate the flowditor.json content based on the analysis above. Remember:
- Use absolute file URIs (file:///path/to/file)
- Include accurate line numbers
- Create logical groupings for related functionality
- Name flows descriptively (e.g., "Token.transfer() Flow", "Admin Access Control")
- Include the entry point function first in each flow's function list

Output only the JSON:`;
    return prompt;
}
/**
 * Estimate token count (rough approximation)
 */
function estimateTokenCount(text) {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
}
/**
 * Get files for analysis based on scope file or all files
 */
async function getFilesForAnalysis(workspacePath) {
    const scopeResult = findScopeFile(workspacePath);
    if (scopeResult.found && scopeResult.files.length > 0) {
        return {
            files: scopeResult.files,
            scopeFile: scopeResult.scopeFile,
            usedScope: true,
        };
    }
    // No scope file or empty scope, use all code files
    const allFiles = findAllCodeFiles(workspacePath);
    return {
        files: allFiles,
        usedScope: false,
    };
}
//# sourceMappingURL=aiPrompt.js.map