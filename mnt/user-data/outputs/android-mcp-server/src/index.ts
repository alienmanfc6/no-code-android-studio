#!/usr/bin/env node

/**
 * Android Development MCP Server
 * Entry point for the Model Context Protocol server providing Android development tools
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import { AndroidMcpTools } from "./tools/AndroidMcpTools.js";
import chalk from "chalk";

const SERVER_NAME = "no-code-android-studio";
const SERVER_VERSION = "1.0.0";

/**
 * Create and configure the MCP server
 */
function createServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION
  });

  // Initialize Android tools and register them
  const androidTools = new AndroidMcpTools(server);
  androidTools.registerTools();

  console.log(chalk.green(`✅ ${SERVER_NAME} v${SERVER_VERSION} initialized`));
  console.log(chalk.blue(`🔧 Registered Android development tools:`));
  console.log(chalk.gray(`   - SDK Management (initialize, install components)`));
  console.log(chalk.gray(`   - Project Creation (create boilerplate projects)`));
  console.log(chalk.gray(`   - Build & Deploy (compile and install to devices)`));
  console.log(chalk.gray(`   - Device Management (ADB operations, file transfer)`));
  console.log(chalk.gray(`   - Debug Tools (logcat, error analysis)`));
  console.log(chalk.gray(`   - Error Auto-Fix (intelligent build error resolution)`));

  return server;
}

/**
 * Start server with stdio transport (for CLI usage)
 */
async function startStdioServer(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  
  console.log(chalk.blue("🚀 Starting Android MCP Server with stdio transport..."));
  
  await server.connect(transport);
  console.log(chalk.green("✅ Server running on stdio"));
}

/**
 * Start server with HTTP transport (for web/API usage)
 */
async function startHttpServer(port: number = 3000): Promise<void> {
  const server = createServer();
  const app = express();
  
  console.log(chalk.blue(`🚀 Starting Android MCP Server with HTTP transport on port ${port}...`));
  
  const transport = new StreamableHTTPServerTransport(app, '/mcp');
  await server.connect(transport);
  
  app.listen(port, () => {
    console.log(chalk.green(`✅ Server running on http://localhost:${port}/mcp`));
    console.log(chalk.gray(`   Use this endpoint to connect MCP clients`));
  });
}

/**
 * Display help information
 */
function showHelp(): void {
  console.log(chalk.bold(`\n${SERVER_NAME} v${SERVER_VERSION}`));
  console.log(chalk.gray("Comprehensive Android development tools for AI coding agents\n"));
  
  console.log(chalk.bold("Usage:"));
  console.log(chalk.gray("  no-code-android-studio [options]\n"));
  
  console.log(chalk.bold("Options:"));
  console.log(chalk.gray("  --stdio          Start server with stdio transport (default)"));
  console.log(chalk.gray("  --http [port]    Start server with HTTP transport (default port: 3000)"));
  console.log(chalk.gray("  --help, -h       Show this help message"));
  console.log(chalk.gray("  --version, -v    Show version information\n"));
  
  console.log(chalk.bold("Features:"));
  console.log(chalk.gray("  📦 Bundled Android SDK and ADB tools"));
  console.log(chalk.gray("  🏗️  Project scaffolding with multiple templates"));
  console.log(chalk.gray("  🔨 Build and deployment automation"));
  console.log(chalk.gray("  📱 Device management and debugging"));
  console.log(chalk.gray("  🤖 Intelligent error analysis and auto-fixing"));
  console.log(chalk.gray("  🔧 Complete development workflow automation\n"));
  
  console.log(chalk.bold("Getting Started:"));
  console.log(chalk.gray("  1. Initialize Android SDK: initialize_android_sdk"));
  console.log(chalk.gray("  2. Create new project: create_android_project"));
  console.log(chalk.gray("  3. Build and deploy: build_and_deploy_android_app"));
  console.log(chalk.gray("  4. Debug with logcat: get_android_logcat\n"));
  
  console.log(chalk.bold("Examples:"));
  console.log(chalk.gray("  # Start with stdio (for OpenCode, Claude Code, etc.)"));
  console.log(chalk.gray("  no-code-android-studio --stdio"));
  console.log(chalk.gray(""));
  console.log(chalk.gray("  # Start HTTP server for web clients"));
  console.log(chalk.gray("  no-code-android-studio --http 3000"));
  console.log(chalk.gray(""));
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  
  // Handle help flag
  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  // Handle version flag
  if (args.includes('--version') || args.includes('-v')) {
    console.log(`${SERVER_NAME} v${SERVER_VERSION}`);
    return;
  }
  
  // Handle HTTP server flag
  const httpIndex = args.indexOf('--http');
  if (httpIndex !== -1) {
    const port = args[httpIndex + 1] ? parseInt(args[httpIndex + 1]) : 3000;
    if (isNaN(port) || port <= 0 || port > 65535) {
      console.error(chalk.red("❌ Invalid port number. Must be between 1 and 65535."));
      process.exit(1);
    }
    await startHttpServer(port);
    return;
  }
  
  // Default to stdio server
  await startStdioServer();
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log(chalk.yellow('\n🛑 Received SIGINT, shutting down gracefully...'));
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log(chalk.yellow('\n🛑 Received SIGTERM, shutting down gracefully...'));
  process.exit(0);
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error(chalk.red('💥 Uncaught Exception:'), error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error(chalk.red('💥 Unhandled Rejection at:'), promise, chalk.red('reason:'), reason);
  process.exit(1);
});

// Run the server
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(chalk.red('💥 Server startup failed:'), error);
    process.exit(1);
  });
}
