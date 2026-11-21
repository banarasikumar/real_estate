const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

const escapePathForRegex = (targetPath) =>
  targetPath
    .split(/[\\/]+/)
    .map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[/\\\\]');

const blockWorkspaceSubpath = (...segments) =>
  new RegExp(`^${escapePathForRegex(path.resolve(workspaceRoot, ...segments))}(?:[/\\\\]|$)`);

const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
  ? [config.resolver.blockList]
  : [];

// 1. Watch only this app, shared workspace packages, and root node_modules
config.watchFolders = [
  projectRoot,
  path.resolve(workspaceRoot, 'packages'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// 2. Let Metro know where to resolve packages in the monorepo
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// 3. Allow Metro to resolve nested/hoisted dependencies cleanly
config.resolver.disableHierarchicalLookup = false;

// 4. Exclude web apps, sibling mobile app, build/cache dirs, and orphaned npm temp dirs
config.resolver.blockList = [
  ...existingBlockList,
  blockWorkspaceSubpath('apps', 'admin-panel'),
  blockWorkspaceSubpath('apps', 'customer-web'),
  blockWorkspaceSubpath('apps', 'owner-app'),
  blockWorkspaceSubpath('.agent'),
  blockWorkspaceSubpath('.turbo'),
  blockWorkspaceSubpath('.git'),
  blockWorkspaceSubpath('docs'),
  blockWorkspaceSubpath('supabase'),
  blockWorkspaceSubpath('scripts'),
  blockWorkspaceSubpath('apps', 'user-app', 'dist'),
  /[/\\]apps[/\\](?:admin-panel|customer-web|owner-app)(?:[/\\]|$)/,
  /[/\\]node_modules[/\\](?:admin-panel|customer-web|owner-app)(?:[/\\]|$)/,
  /(?:^|[/\\])\.(?:next|turbo|git)(?:[/\\]|$)/,
  /(?:^|[/\\])(?:apps|packages)[/\\][^/\\]+[/\\](?:dist|\.next|\.turbo)(?:[/\\]|$)/,
  /^dist(?:[/\\]|$)/,
  /[/\\]node_modules[/\\](?:@[^/\\]+[/\\])?\.[a-zA-Z0-9_-]+-[A-Za-z0-9]{8}(?:[/\\]|$)/,
];

module.exports = config;
