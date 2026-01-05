/**
 * Result of scope file parsing
 */
interface ScopeResult {
    found: boolean;
    scopeFile?: string;
    files: string[];
}
/**
 * Find and parse scope file in workspace root
 */
export declare function findScopeFile(workspacePath: string): ScopeResult;
/**
 * Find all code files in workspace (when no scope file exists)
 */
export declare function findAllCodeFiles(workspacePath: string): string[];
/**
 * Generate the AI analysis prompt
 */
export declare function generateAIAnalysisPrompt(workspacePath: string, files: string[], scopeFileName?: string): string;
/**
 * Estimate token count (rough approximation)
 */
export declare function estimateTokenCount(text: string): number;
/**
 * Get files for analysis based on scope file or all files
 */
export declare function getFilesForAnalysis(workspacePath: string): Promise<{
    files: string[];
    scopeFile?: string;
    usedScope: boolean;
}>;
export {};
