#!/usr/bin/env node
'use strict';

// Asks for confirmation before agent edit tools change generated Web Edition outputs in the repo root.
// Native Copilot preToolUse input uses camelCase fields and top-level permissionDecision output.

const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const GENERATED = /^(ucblogo\.(html|js|wasm)|sw\.js|workbox-[0-9a-f]{8}\.js)$/;
const PATH_KEYS = new Set(['filePath', 'file_path', 'path', 'paths', 'filePaths', 'file_paths', 'old_path', 'new_path']);
const READ_ONLY_TOOLS = new Set([
    'view', 'grep', 'glob', 'web_fetch', 'web_search',
    'copilot_getNotebookSummary',
    'file_search',
    'get_errors',
    'grep_search',
    'list_dir',
    'read',
    'read_file',
    'read_notebook_cell_output',
    'semantic_search',
    'vscode_listCodeUsages',
]);
const TOOL_BATCHES = new Set(['multi_tool_use.parallel', 'multi_tool_use.sequential']);

function collectToolNames(value, found = []) {
    if (Array.isArray(value)) {
        value.forEach((item) => collectToolNames(item, found));
    } else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) {
            if ((key === 'toolName' || key === 'tool_name' || key === 'recipient_name') && typeof item === 'string') {
                found.push(item.replace(/^functions\./, ''));
            } else {
                collectToolNames(item, found);
            }
        }
    }
    return found;
}

function isReadOnlyRequest(input) {
    const toolNames = collectToolNames(input).filter((name) => !TOOL_BATCHES.has(name));
    return toolNames.length > 0 && toolNames.every((name) => READ_ONLY_TOOLS.has(name));
}

function collectPaths(value, found = []) {
    if (Array.isArray(value)) {
        value.forEach((item) => collectPaths(item, found));
    } else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) {
            if (PATH_KEYS.has(key)) {
                if (typeof item === 'string') found.push(item);
                else if (Array.isArray(item)) found.push(...item.filter((entry) => typeof entry === 'string'));
            } else {
                collectPaths(item, found);
            }
        }
    }
    return [...new Set(found)];
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
    let input;
    try {
        input = JSON.parse(raw);
    } catch {
        return;
    }
    if (isReadOnlyRequest(input)) return;

    const toolArgs = input.toolArgs ?? input.tool_input ?? {};
    const hit = collectPaths(toolArgs)
        .map((file) => path.resolve(ROOT, file))
        .find((file) => path.dirname(file) === ROOT && GENERATED.test(path.basename(file)));
    if (!hit) return;
    process.stdout.write(JSON.stringify({
        permissionDecision: 'ask',
        permissionDecisionReason: `${path.basename(hit)} is a generated build output. Edit its source (shell.html, pre.js, liblogo.js, workbox-config.js, Makefile.am) and rebuild instead.`,
    }));
});
