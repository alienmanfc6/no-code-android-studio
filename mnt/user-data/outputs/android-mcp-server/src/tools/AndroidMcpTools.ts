/**
 * Android Development MCP Tools
 * Provides comprehensive Android development capabilities through MCP protocol
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { AndroidSdkManager } from '../services/AndroidSdkManager.js';
import { AdbService } from '../services/AdbService.js';
import { ProjectScaffolder } from '../services/ProjectScaffolder.js';
import { BuildService } from '../services/BuildService.js';
import * as schemas from '../schemas/index.js';
import type { 
  AndroidDevice, 
  BuildResult, 
  DeployResult, 
  AndroidProject,
  LogcatEntry,
  AndroidSdkConfig 
} from '../types.js';
import { z } from 'zod';
import chalk from 'chalk';
import path from 'path';

export class AndroidMcpTools {
  private server: McpServer;
  private sdkManager: AndroidSdkManager;
  private adbService: AdbService;
  private projectScaffolder: ProjectScaffolder;
  private buildService: BuildService;
  private isInitialized = false;

  constructor(server: McpServer) {
    this.server = server;
    this.sdkManager = new AndroidSdkManager();
    this.adbService = new AdbService(this.sdkManager);
    this.projectScaffolder = new ProjectScaffolder();
    this.buildService = new BuildService(this.sdkManager, this.adbService);
  }

  /**
   * Register all Android development tools
   */
  registerTools(): void {
    // SDK Management Tools
    this.registerInitializeSdkTool();
    this.registerGetSdkInfoTool();
    this.registerInstallSdkComponentTool();

    // Project Creation and Management Tools
    this.registerCreateProjectTool();
    this.registerGetProjectInfoTool();
    this.registerAddDependencyTool();
    this.registerUpdateGradleTool();

    // Device Management Tools  
    this.registerListDevicesTool();
    this.registerAdbCommandTool();
    this.registerPushFileTool();
    this.registerPullFileTool();

    // Build and Deployment Tools
    this.registerBuildProjectTool();
    this.registerBuildAndDeployTool();
    this.registerAnalyzeBuildErrorsTool();
    this.registerAutoFixErrorsTool();

    // App Management Tools
    this.registerInstallApkTool();
    this.registerUninstallAppTool();
    this.registerStartAppTool();
    this.registerStopAppTool();
    this.registerClearAppDataTool();

    // Debugging Tools
    this.registerGetLogcatTool();
    this.registerStartLogcatStreamTool();

    // Emulator Tools (for future enhancement)
    this.registerCreateEmulatorTool();
    this.registerStartEmulatorTool();
    this.registerListEmulatorsTool();
  }

  /**
   * Initialize SDK Tool
   */
  private registerInitializeSdkTool(): void {
    this.server.registerTool(
      "initialize_android_sdk",
      {
        title: "Initialize Android SDK",
        description: "Download and install Android SDK with essential components including ADB, build tools, and platform APIs. This bundles everything needed for Android development.",
        inputSchema: schemas.InitializeSdkSchema,
        outputSchema: schemas.SdkComponentSchema.array()
      },
      async ({ force }) => {
        try {
          console.log(chalk.blue('🔧 Initializing Android SDK...'));
          
          if (!force && await this.sdkManager.isInitialized()) {
            const config = await this.sdkManager.getSdkConfig();
            return {
              content: [{
                type: "text",
                text: "Android SDK is already initialized and ready to use."
              }],
              structuredContent: {
                components: config.components,
                sdkPath: config.sdkPath,
                javaHome: config.javaHome
              }
            };
          }

          const config = await this.sdkManager.initializeSdk();
          this.isInitialized = true;

          console.log(chalk.green('✅ Android SDK initialized successfully!'));
          
          return {
            content: [{
              type: "text", 
              text: `Android SDK initialized successfully!\n\nSDK Path: ${config.sdkPath}\nJava Home: ${config.javaHome}\nInstalled Components: ${config.components.length}\n\nYou can now create Android projects, build apps, and deploy to devices.`
            }],
            structuredContent: {
              components: config.components,
              sdkPath: config.sdkPath,
              javaHome: config.javaHome
            }
          };
        } catch (error) {
          console.error(chalk.red('❌ SDK initialization failed:'), error);
          return {
            content: [{
              type: "text",
              text: `Failed to initialize Android SDK: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Get SDK Info Tool
   */
  private registerGetSdkInfoTool(): void {
    this.server.registerTool(
      "get_android_sdk_info",
      {
        title: "Get Android SDK Information",
        description: "Retrieve information about the current Android SDK installation, including installed components and paths.",
        inputSchema: schemas.GetSdkInfoSchema,
        outputSchema: z.object({
          sdkPath: z.string(),
          javaHome: z.string(),
          components: schemas.SdkComponentSchema.array()
        })
      },
      async ({ includeComponents }) => {
        try {
          const config = await this.sdkManager.getSdkConfig();
          
          return {
            content: [{
              type: "text",
              text: `Android SDK Information:\n\nSDK Path: ${config.sdkPath}\nJava Home: ${config.javaHome}\nInstalled Components: ${config.components.length}`
            }],
            structuredContent: {
              sdkPath: config.sdkPath,
              javaHome: config.javaHome,
              components: includeComponents ? config.components : []
            }
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to get SDK info: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Install SDK Component Tool
   */
  private registerInstallSdkComponentTool(): void {
    this.server.registerTool(
      "install_sdk_component",
      {
        title: "Install Android SDK Component", 
        description: "Install specific Android SDK components like platforms, build-tools, or system images.",
        inputSchema: schemas.InstallSdkComponentSchema
      },
      async ({ component, acceptLicenses }) => {
        try {
          await this.sdkManager.installSdkComponent(component);
          
          return {
            content: [{
              type: "text",
              text: `Successfully installed SDK component: ${component}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text", 
              text: `Failed to install SDK component: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Create Project Tool
   */
  private registerCreateProjectTool(): void {
    this.server.registerTool(
      "create_android_project",
      {
        title: "Create Android Project",
        description: "Create a new Android project with boilerplate code, build files, and project structure. Similar to Android Studio's 'New Project' wizard but fully automated.",
        inputSchema: schemas.CreateProjectSchema,
        outputSchema: schemas.ProjectInfoSchema
      },
      async (options) => {
        try {
          await this.ensureInitialized();
          
          console.log(chalk.blue(`🏗️  Creating Android project: ${options.name}`));
          
          const project = await this.projectScaffolder.createProject(options);
          
          console.log(chalk.green('✅ Android project created successfully!'));
          
          return {
            content: [{
              type: "text",
              text: `Android project "${project.name}" created successfully!\n\nProject Details:\n- Package: ${project.packageName}\n- Language: ${project.language}\n- Template: ${project.template.name}\n- Min SDK: ${project.minSdk}\n- Target SDK: ${project.targetSdk}\n- Path: ${project.path}\n\nYou can now build and deploy this project to Android devices.`
            }],
            structuredContent: project
          };
        } catch (error) {
          console.error(chalk.red('❌ Project creation failed:'), error);
          return {
            content: [{
              type: "text",
              text: `Failed to create Android project: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * List Devices Tool
   */
  private registerListDevicesTool(): void {
    this.server.registerTool(
      "list_android_devices",
      {
        title: "List Android Devices",
        description: "List all connected Android devices and emulators with detailed information including model, Android version, and API level.",
        inputSchema: schemas.ListDevicesSchema,
        outputSchema: schemas.DeviceInfoSchema.array()
      },
      async ({ includeOffline }) => {
        try {
          await this.ensureInitialized();
          
          const devices = await this.adbService.listDevices();
          const filteredDevices = includeOffline 
            ? devices 
            : devices.filter(d => d.state === 'device');

          const deviceSummary = filteredDevices.map(d => 
            `${d.id} - ${d.model || 'Unknown'} (${d.state}) - Android ${d.android_version || 'Unknown'}`
          ).join('\n');

          return {
            content: [{
              type: "text",
              text: `Connected Android Devices (${filteredDevices.length}):\n\n${deviceSummary || 'No devices found'}`
            }],
            structuredContent: filteredDevices
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to list devices: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Build Project Tool
   */
  private registerBuildProjectTool(): void {
    this.server.registerTool(
      "build_android_project",
      {
        title: "Build Android Project",
        description: "Compile an Android project and generate APK. Equivalent to running './gradlew assembleDebug' or './gradlew assembleRelease'.",
        inputSchema: schemas.BuildProjectSchema,
        outputSchema: schemas.BuildResultSchema
      },
      async ({ projectPath, buildType, clean }) => {
        try {
          await this.ensureInitialized();
          
          console.log(chalk.blue(`🔨 Building project: ${buildType}`));
          
          const result = await this.buildService.buildProject(projectPath, buildType, clean);
          
          const resultText = result.success
            ? `Build completed successfully in ${result.buildTime}ms\n\nAPK: ${result.outputPath}\nSize: ${result.apkSize ? Math.round(result.apkSize / 1024 / 1024 * 100) / 100 : 'Unknown'}MB`
            : `Build failed with ${result.errors.length} error(s):\n\n${result.errors.map(e => `${e.file}:${e.line} - ${e.message}`).join('\n')}`;

          return {
            content: [{
              type: "text",
              text: resultText
            }],
            structuredContent: result
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Build failed: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Build and Deploy Tool
   */
  private registerBuildAndDeployTool(): void {
    this.server.registerTool(
      "build_and_deploy_android_app",
      {
        title: "Build and Deploy Android App",
        description: "Build an Android project and deploy it to a connected device, then optionally launch the app. This is equivalent to Android Studio's 'Run' button.",
        inputSchema: schemas.BuildAndDeploySchema,
        outputSchema: schemas.DeployResultSchema
      },
      async ({ projectPath, deviceId, buildType, autoLaunch }) => {
        try {
          await this.ensureInitialized();
          
          console.log(chalk.blue(`🚀 Building and deploying to device...`));
          
          const result = await this.buildService.buildAndDeploy(
            projectPath, 
            deviceId, 
            buildType, 
            autoLaunch
          );

          const resultText = result.success
            ? `Successfully deployed to ${result.deviceId}\nPackage: ${result.packageName}${result.launchTime ? `\nLaunch time: ${result.launchTime}ms` : ''}`
            : `Deployment failed: ${result.error}`;

          return {
            content: [{
              type: "text",
              text: resultText
            }],
            structuredContent: result
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Deploy failed: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Install APK Tool
   */
  private registerInstallApkTool(): void {
    this.server.registerTool(
      "install_android_apk",
      {
        title: "Install Android APK",
        description: "Install an APK file to a connected Android device or emulator.",
        inputSchema: schemas.InstallApkSchema,
        outputSchema: schemas.DeployResultSchema
      },
      async ({ apkPath, deviceId, replace }) => {
        try {
          await this.ensureInitialized();
          
          const result = await this.adbService.installApk(apkPath, deviceId, replace);
          
          const resultText = result.success
            ? `Successfully installed ${result.packageName} on ${result.deviceId}`
            : `Installation failed: ${result.error}`;

          return {
            content: [{
              type: "text",
              text: resultText
            }],
            structuredContent: result
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `APK installation failed: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Start App Tool
   */
  private registerStartAppTool(): void {
    this.server.registerTool(
      "start_android_app",
      {
        title: "Start Android App",
        description: "Launch an Android app on a connected device by package name and activity.",
        inputSchema: schemas.StartAppSchema,
        outputSchema: schemas.DeployResultSchema
      },
      async ({ packageName, activityName, deviceId }) => {
        try {
          await this.ensureInitialized();
          
          const result = await this.adbService.startActivity(packageName, activityName, deviceId);
          
          const resultText = result.success
            ? `Successfully started ${packageName} on ${result.deviceId}`
            : `Failed to start app: ${result.error}`;

          return {
            content: [{
              type: "text",
              text: resultText
            }],
            structuredContent: result
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to start app: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Get Logcat Tool
   */
  private registerGetLogcatTool(): void {
    this.server.registerTool(
      "get_android_logcat",
      {
        title: "Get Android Logcat",
        description: "Retrieve Android device logs (logcat) for debugging. Can filter by log level and package name.",
        inputSchema: schemas.GetLogcatSchema,
        outputSchema: schemas.LogcatEntrySchema.array()
      },
      async ({ deviceId, filter, count, packageName }) => {
        try {
          await this.ensureInitialized();
          
          let entries = await this.adbService.getLogcat(deviceId, filter, count);
          
          // Filter by package name if provided
          if (packageName) {
            entries = entries.filter(entry => 
              entry.tag.includes(packageName) || entry.message.includes(packageName)
            );
          }

          const logText = entries.map(entry => 
            `${entry.timestamp} ${entry.level}/${entry.tag}: ${entry.message}`
          ).join('\n');

          return {
            content: [{
              type: "text",
              text: `Logcat entries (${entries.length}):\n\n${logText}`
            }],
            structuredContent: entries
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to get logcat: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Analyze Build Errors Tool
   */
  private registerAnalyzeBuildErrorsTool(): void {
    this.server.registerTool(
      "analyze_android_build_errors",
      {
        title: "Analyze Android Build Errors",
        description: "Analyze Android build errors and suggest fixes. This tool can automatically diagnose common compilation, dependency, and configuration issues.",
        inputSchema: schemas.AnalyzeBuildErrorsSchema
      },
      async ({ projectPath, buildOutput }) => {
        try {
          await this.ensureInitialized();
          
          let errors;
          if (buildOutput) {
            // Parse errors from provided build output
            errors = (this.buildService as any).parseBuildErrors(buildOutput);
          } else {
            // Try to build project to get current errors
            const buildResult = await this.buildService.buildProject(projectPath, 'debug');
            errors = buildResult.errors;
          }

          const analyses = await this.buildService.analyzeErrors(errors, projectPath);
          
          const analysisText = analyses.map(analysis => 
            `Error: ${analysis.originalError.message}\n` +
            `Type: ${analysis.errorType}\n` +
            `Suggested Fix: ${analysis.suggestedFix}\n` +
            `Confidence: ${Math.round(analysis.confidence * 100)}%\n` +
            `Actions: ${analysis.requiredActions.length}\n`
          ).join('\n---\n');

          return {
            content: [{
              type: "text",
              text: `Build Error Analysis:\n\n${analysisText}`
            }],
            structuredContent: analyses
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to analyze build errors: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  /**
   * Auto Fix Errors Tool
   */
  private registerAutoFixErrorsTool(): void {
    this.server.registerTool(
      "auto_fix_android_build_errors",
      {
        title: "Auto-Fix Android Build Errors",
        description: "Automatically fix Android build errors by applying suggested solutions. Only applies fixes with high confidence levels.",
        inputSchema: schemas.AutoFixErrorsSchema
      },
      async ({ projectPath, confidenceThreshold }) => {
        try {
          await this.ensureInitialized();
          
          // Build project to get current errors
          const buildResult = await this.buildService.buildProject(projectPath, 'debug');
          
          if (buildResult.success) {
            return {
              content: [{
                type: "text",
                text: "Project builds successfully - no fixes needed!"
              }]
            };
          }

          const analyses = await this.buildService.analyzeErrors(buildResult.errors, projectPath);
          const fixableAnalyses = analyses.filter(a => a.confidence >= confidenceThreshold);
          
          if (fixableAnalyses.length === 0) {
            return {
              content: [{
                type: "text",
                text: `No high-confidence fixes available. ${analyses.length} errors analyzed, but none meet the confidence threshold of ${confidenceThreshold}.`
              }]
            };
          }

          await this.buildService.autoFixErrors(fixableAnalyses, projectPath);
          
          return {
            content: [{
              type: "text",
              text: `Applied ${fixableAnalyses.length} automatic fixes. Try building the project again to see if errors are resolved.`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to auto-fix errors: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  // Placeholder methods for remaining tools
  private registerGetProjectInfoTool(): void {
    this.server.registerTool(
      "get_android_project_info",
      {
        title: "Get Android Project Information",
        description: "Get detailed information about an Android project including dependencies, build configuration, and structure.",
        inputSchema: schemas.GetProjectInfoSchema,
        outputSchema: schemas.ProjectInfoSchema
      },
      async ({ projectPath }) => {
        // Implementation would parse build.gradle and manifest files
        return {
          content: [{
            type: "text",
            text: "Project info feature coming soon!"
          }]
        };
      }
    );
  }

  private registerAddDependencyTool(): void {
    this.server.registerTool(
      "add_android_dependency",
      {
        title: "Add Android Dependency",
        description: "Add a Gradle dependency to an Android project's build.gradle file.",
        inputSchema: schemas.AddDependencySchema
      },
      async ({ projectPath, dependency, configuration }) => {
        // Implementation would modify build.gradle file
        return {
          content: [{
            type: "text",
            text: "Add dependency feature coming soon!"
          }]
        };
      }
    );
  }

  private registerUpdateGradleTool(): void {
    this.server.registerTool(
      "update_android_gradle",
      {
        title: "Update Android Gradle",
        description: "Update Gradle and Android Gradle Plugin versions in an Android project.",
        inputSchema: schemas.UpdateGradleSchema
      },
      async ({ projectPath, gradleVersion, agpVersion }) => {
        return {
          content: [{
            type: "text",
            text: "Update Gradle feature coming soon!"
          }]
        };
      }
    );
  }

  private registerAdbCommandTool(): void {
    this.server.registerTool(
      "execute_adb_command",
      {
        title: "Execute ADB Command",
        description: "Execute a custom ADB (Android Debug Bridge) command on a connected device.",
        inputSchema: schemas.ExecuteAdbCommandSchema
      },
      async ({ command, deviceId, timeout }) => {
        try {
          const result = await this.adbService.executeCommand({
            command: command.split(' ')[0],
            args: command.split(' ').slice(1),
            deviceId,
            timeout
          });

          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Command output:\n${result.output}`
                : `Command failed: ${result.error}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to execute ADB command: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerPushFileTool(): void {
    this.server.registerTool(
      "push_file_to_android",
      {
        title: "Push File to Android Device",
        description: "Push a local file to an Android device using ADB.",
        inputSchema: schemas.PushFileSchema
      },
      async ({ localPath, remotePath, deviceId }) => {
        try {
          const result = await this.adbService.pushFile(localPath, remotePath, deviceId);
          
          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Successfully pushed file to device: ${localPath} -> ${remotePath}`
                : `Failed to push file: ${result.error}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to push file: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerPullFileTool(): void {
    this.server.registerTool(
      "pull_file_from_android",
      {
        title: "Pull File from Android Device", 
        description: "Pull a file from an Android device to local system using ADB.",
        inputSchema: schemas.PullFileSchema
      },
      async ({ remotePath, localPath, deviceId }) => {
        try {
          const result = await this.adbService.pullFile(remotePath, localPath, deviceId);
          
          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Successfully pulled file from device: ${remotePath} -> ${localPath}`
                : `Failed to pull file: ${result.error}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to pull file: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerUninstallAppTool(): void {
    this.server.registerTool(
      "uninstall_android_app",
      {
        title: "Uninstall Android App",
        description: "Uninstall an Android app from a connected device by package name.",
        inputSchema: schemas.UninstallAppSchema,
        outputSchema: schemas.DeployResultSchema
      },
      async ({ packageName, deviceId }) => {
        try {
          const result = await this.adbService.uninstallApp(packageName, deviceId);
          
          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Successfully uninstalled ${packageName} from ${result.deviceId}`
                : `Failed to uninstall app: ${result.error}`
            }],
            structuredContent: result
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to uninstall app: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerStopAppTool(): void {
    this.server.registerTool(
      "stop_android_app",
      {
        title: "Stop Android App",
        description: "Force stop an Android app on a connected device.",
        inputSchema: schemas.StopAppSchema
      },
      async ({ packageName, deviceId }) => {
        try {
          const result = await this.adbService.stopApp(packageName, deviceId);
          
          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Successfully stopped ${packageName}`
                : `Failed to stop app: ${result.error}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to stop app: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerClearAppDataTool(): void {
    this.server.registerTool(
      "clear_android_app_data",
      {
        title: "Clear Android App Data",
        description: "Clear all data for an Android app on a connected device.",
        inputSchema: schemas.ClearAppDataSchema
      },
      async ({ packageName, deviceId }) => {
        try {
          const result = await this.adbService.clearAppData(packageName, deviceId);
          
          return {
            content: [{
              type: "text",
              text: result.success 
                ? `Successfully cleared data for ${packageName}`
                : `Failed to clear app data: ${result.error}`
            }]
          };
        } catch (error) {
          return {
            content: [{
              type: "text",
              text: `Failed to clear app data: ${error instanceof Error ? error.message : String(error)}`
            }],
            isError: true
          };
        }
      }
    );
  }

  private registerStartLogcatStreamTool(): void {
    this.server.registerTool(
      "start_android_logcat_stream",
      {
        title: "Start Android Logcat Stream",
        description: "Start a real-time logcat stream for debugging Android apps.",
        inputSchema: schemas.StartLogcatStreamSchema
      },
      async ({ deviceId, filter, packageName }) => {
        return {
          content: [{
            type: "text",
            text: "Logcat streaming feature coming soon! Use get_android_logcat for now to retrieve logs."
          }]
        };
      }
    );
  }

  // Emulator tools (placeholders for future implementation)
  private registerCreateEmulatorTool(): void {
    this.server.registerTool(
      "create_android_emulator",
      {
        title: "Create Android Emulator",
        description: "Create a new Android Virtual Device (AVD) emulator.",
        inputSchema: schemas.CreateEmulatorSchema
      },
      async ({ name, device, systemImage, sdCardSize }) => {
        return {
          content: [{
            type: "text",
            text: "Emulator creation feature coming soon!"
          }]
        };
      }
    );
  }

  private registerStartEmulatorTool(): void {
    this.server.registerTool(
      "start_android_emulator",
      {
        title: "Start Android Emulator",
        description: "Start an existing Android Virtual Device (AVD) emulator.",
        inputSchema: schemas.StartEmulatorSchema
      },
      async ({ name, headless }) => {
        return {
          content: [{
            type: "text", 
            text: "Emulator startup feature coming soon!"
          }]
        };
      }
    );
  }

  private registerListEmulatorsTool(): void {
    this.server.registerTool(
      "list_android_emulators",
      {
        title: "List Android Emulators",
        description: "List available Android Virtual Devices (AVDs).",
        inputSchema: schemas.ListEmulatorsSchema
      },
      async ({ includeRunning }) => {
        return {
          content: [{
            type: "text",
            text: "Emulator listing feature coming soon!"
          }]
        };
      }
    );
  }

  /**
   * Ensure SDK is initialized before running tools
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.isInitialized && !(await this.sdkManager.isInitialized())) {
      throw new Error('Android SDK is not initialized. Please run "initialize_android_sdk" first.');
    }
    this.isInitialized = true;
  }
}
