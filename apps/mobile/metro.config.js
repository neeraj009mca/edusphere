// This repository uses independent client lockfiles; explicitly include shared TS.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);
const workspaceRoot = path.resolve(projectRoot, '../..');
config.watchFolders = [...new Set([...(config.watchFolders || []), path.join(workspaceRoot, 'packages/shared')])];
config.resolver.nodeModulesPaths = [path.join(projectRoot, 'node_modules')];
module.exports = config;
