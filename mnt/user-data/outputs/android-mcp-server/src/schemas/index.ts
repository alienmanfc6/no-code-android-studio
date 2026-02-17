/**
 * Zod schemas for input validation
 */

import { z } from 'zod';

// Basic schemas
export const PackageNameSchema = z.string().regex(
  /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)*$/,
  'Invalid package name format'
);

export const ProjectNameSchema = z.string().min(1).max(50).regex(
  /^[a-zA-Z][a-zA-Z0-9_\-\s]*$/,
  'Project name must start with letter and contain only letters, numbers, spaces, hyphens, and underscores'
);

export const DeviceIdSchema = z.string().optional();

export const BuildTypeSchema = z.enum(['debug', 'release']).default('debug');

export const LanguageSchema = z.enum(['java', 'kotlin']).default('kotlin');

export const TemplateTypeSchema = z.enum([
  'empty_activity',
  'basic_activity', 
  'bottom_navigation',
  'fragment_list',
  'navigation_drawer',
  'tabbed_activity',
  'fullscreen_activity',
  'login_activity',
  'settings_activity'
]).default('empty_activity');

// Tool input schemas
export const InitializeSdkSchema = z.object({
  force: z.boolean().default(false).describe('Force re-installation of SDK components')
});

export const CreateProjectSchema = z.object({
  name: ProjectNameSchema.describe('Name of the Android project'),
  packageName: PackageNameSchema.describe('Java/Kotlin package name (e.g., com.example.myapp)'),
  language: LanguageSchema.describe('Programming language for the project'),
  template: TemplateTypeSchema.describe('Project template type'),
  minSdk: z.number().int().min(16).max(34).default(24).describe('Minimum Android API level'),
  targetSdk: z.number().int().min(16).max(35).default(35).describe('Target Android API level'),
  useAndroidX: z.boolean().default(true).describe('Use AndroidX libraries instead of support libraries'),
  includeTests: z.boolean().default(true).describe('Include unit and instrumentation test files'),
  outputPath: z.string().default('.').describe('Output directory for the project')
});

export const ListDevicesSchema = z.object({
  includeOffline: z.boolean().default(false).describe('Include offline/unauthorized devices in the list')
});

export const BuildProjectSchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  buildType: BuildTypeSchema.describe('Build variant to compile'),
  clean: z.boolean().default(false).describe('Clean project before building')
});

export const BuildAndDeploySchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)'),
  buildType: BuildTypeSchema.describe('Build variant to compile and deploy'),
  autoLaunch: z.boolean().default(true).describe('Automatically launch the app after installation')
});

export const InstallApkSchema = z.object({
  apkPath: z.string().describe('Path to the APK file to install'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)'),
  replace: z.boolean().default(true).describe('Replace existing app if installed')
});

export const UninstallAppSchema = z.object({
  packageName: z.string().describe('Package name of the app to uninstall'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const StartAppSchema = z.object({
  packageName: z.string().describe('Package name of the app to start'),
  activityName: z.string().default('.MainActivity').describe('Activity name to launch (e.g., .MainActivity)'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const StopAppSchema = z.object({
  packageName: z.string().describe('Package name of the app to stop'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const ClearAppDataSchema = z.object({
  packageName: z.string().describe('Package name of the app to clear data for'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const GetLogcatSchema = z.object({
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)'),
  filter: z.enum(['V', 'D', 'I', 'W', 'E', 'F']).default('D').describe('Log level filter (Verbose, Debug, Info, Warning, Error, Fatal)'),
  count: z.number().int().min(10).max(1000).default(100).describe('Number of log entries to retrieve'),
  packageName: z.string().optional().describe('Filter logs by package name (optional)')
});

export const StartLogcatStreamSchema = z.object({
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)'),
  filter: z.enum(['V', 'D', 'I', 'W', 'E', 'F']).default('D').describe('Log level filter'),
  packageName: z.string().optional().describe('Filter logs by package name (optional)')
});

export const ExecuteAdbCommandSchema = z.object({
  command: z.string().describe('ADB command to execute (without "adb" prefix)'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)'),
  timeout: z.number().int().positive().default(30000).describe('Command timeout in milliseconds')
});

export const PushFileSchema = z.object({
  localPath: z.string().describe('Local file path to push'),
  remotePath: z.string().describe('Remote path on device'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const PullFileSchema = z.object({
  remotePath: z.string().describe('Remote file path on device'),
  localPath: z.string().describe('Local path to save file'),
  deviceId: DeviceIdSchema.describe('Target device ID (optional, uses first available device)')
});

export const AnalyzeBuildErrorsSchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  buildOutput: z.string().optional().describe('Build output text to analyze (optional)')
});

export const AutoFixErrorsSchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  confidenceThreshold: z.number().min(0).max(1).default(0.8).describe('Minimum confidence level to apply fixes (0-1)')
});

export const GetSdkInfoSchema = z.object({
  includeComponents: z.boolean().default(true).describe('Include detailed component information')
});

export const InstallSdkComponentSchema = z.object({
  component: z.string().describe('SDK component to install (e.g., "platforms;android-34")'),
  acceptLicenses: z.boolean().default(true).describe('Automatically accept SDK licenses')
});

export const GetProjectInfoSchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory')
});

export const AddDependencySchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  dependency: z.string().describe('Gradle dependency to add (e.g., "androidx.lifecycle:lifecycle-viewmodel-ktx:2.7.0")'),
  configuration: z.enum(['implementation', 'api', 'testImplementation', 'androidTestImplementation']).default('implementation').describe('Gradle dependency configuration')
});

export const UpdateGradleSchema = z.object({
  projectPath: z.string().describe('Path to the Android project directory'),
  gradleVersion: z.string().optional().describe('Gradle version to update to (optional)'),
  agpVersion: z.string().optional().describe('Android Gradle Plugin version to update to (optional)')
});

export const CreateEmulatorSchema = z.object({
  name: z.string().describe('Name for the AVD (Android Virtual Device)'),
  device: z.string().default('pixel_6').describe('Device type (e.g., pixel_6, nexus_5x)'),
  systemImage: z.string().default('system-images;android-34;google_apis;x86_64').describe('System image to use'),
  sdCardSize: z.string().default('512M').describe('SD card size (e.g., 512M, 1G)')
});

export const StartEmulatorSchema = z.object({
  name: z.string().describe('Name of the AVD to start'),
  headless: z.boolean().default(false).describe('Start emulator in headless mode (no UI)')
});

export const ListEmulatorsSchema = z.object({
  includeRunning: z.boolean().default(true).describe('Include currently running emulators')
});

// Output schemas for structured responses
export const DeviceInfoSchema = z.object({
  id: z.string(),
  model: z.string(),
  product: z.string(),
  device: z.string(),
  state: z.enum(['device', 'offline', 'unauthorized', 'bootloader', 'recovery']),
  api_level: z.number().optional(),
  android_version: z.string().optional(),
  manufacturer: z.string().optional(),
  build_id: z.string().optional(),
  cpu_abi: z.string().optional()
});

export const BuildResultSchema = z.object({
  success: z.boolean(),
  outputPath: z.string().optional(),
  errors: z.array(z.object({
    file: z.string(),
    line: z.number(),
    column: z.number(),
    message: z.string(),
    severity: z.enum(['error', 'warning'])
  })),
  warnings: z.array(z.string()),
  buildTime: z.number(),
  apkSize: z.number().optional()
});

export const DeployResultSchema = z.object({
  success: z.boolean(),
  deviceId: z.string(),
  packageName: z.string(),
  launchTime: z.number().optional(),
  error: z.string().optional()
});

export const LogcatEntrySchema = z.object({
  timestamp: z.string(),
  pid: z.number(),
  tid: z.number(),
  level: z.enum(['V', 'D', 'I', 'W', 'E', 'F']),
  tag: z.string(),
  message: z.string()
});

export const SdkComponentSchema = z.object({
  type: z.enum(['platform', 'build-tools', 'platform-tools', 'tools', 'emulator', 'system-images']),
  version: z.string(),
  description: z.string(),
  installed: z.boolean(),
  path: z.string().optional(),
  size: z.number().optional()
});

export const ProjectInfoSchema = z.object({
  name: z.string(),
  packageName: z.string(),
  path: z.string(),
  buildType: z.enum(['debug', 'release']),
  minSdk: z.number(),
  targetSdk: z.number(),
  compileSdk: z.number(),
  applicationId: z.string(),
  versionCode: z.number(),
  versionName: z.string(),
  language: z.enum(['java', 'kotlin']),
  dependencies: z.array(z.string()).optional()
});
