/**
 * Core types and interfaces for Android MCP Server
 */

export interface AndroidDevice {
  id: string;
  model: string;
  product: string;
  device: string;
  transport_id: string;
  state: 'device' | 'offline' | 'unauthorized' | 'bootloader' | 'recovery';
  api_level?: number;
  android_version?: string;
  manufacturer?: string;
  build_id?: string;
  cpu_abi?: string;
}

export interface AndroidProject {
  name: string;
  packageName: string;
  path: string;
  buildType: 'debug' | 'release';
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  applicationId: string;
  versionCode: number;
  versionName: string;
  language: 'java' | 'kotlin';
  template: AndroidProjectTemplate;
}

export interface AndroidProjectTemplate {
  type: 'empty_activity' | 'basic_activity' | 'bottom_navigation' | 'fragment_list' | 'master_detail' | 'navigation_drawer' | 'tabbed_activity' | 'fullscreen_activity' | 'login_activity' | 'settings_activity';
  name: string;
  description: string;
  files: AndroidTemplateFile[];
}

export interface AndroidTemplateFile {
  path: string;
  content: string;
  isTemplate: boolean; // if true, content contains template variables
}

export interface BuildResult {
  success: boolean;
  outputPath?: string;
  errors: BuildError[];
  warnings: string[];
  buildTime: number;
  apkSize?: number;
}

export interface BuildError {
  file: string;
  line: number;
  column: number;
  message: string;
  severity: 'error' | 'warning';
  errorCode?: string;
  suggestion?: string;
}

export interface DeployResult {
  success: boolean;
  deviceId: string;
  packageName: string;
  launchTime?: number;
  error?: string;
}

export interface AndroidSdkComponent {
  type: 'platform' | 'build-tools' | 'platform-tools' | 'tools' | 'emulator' | 'system-images';
  version: string;
  description: string;
  installed: boolean;
  path?: string;
  size?: number;
}

export interface AndroidSdkConfig {
  sdkPath: string;
  ndkPath?: string;
  javaHome: string;
  gradleHome?: string;
  components: AndroidSdkComponent[];
}

export interface ProjectScaffoldOptions {
  name: string;
  packageName: string;
  language: 'java' | 'kotlin';
  template: string;
  minSdk: number;
  targetSdk: number;
  useAndroidX: boolean;
  includeTests: boolean;
  outputPath: string;
}

export interface AdbCommand {
  command: string;
  args: string[];
  deviceId?: string;
  timeout?: number;
}

export interface AdbResult {
  success: boolean;
  output: string;
  error?: string;
  exitCode: number;
  command: string;
}

export interface LogcatEntry {
  timestamp: string;
  pid: number;
  tid: number;
  level: 'V' | 'D' | 'I' | 'W' | 'E' | 'F';
  tag: string;
  message: string;
}

export interface ManifestPermission {
  name: string;
  required: boolean;
  description: string;
  protectionLevel: 'normal' | 'dangerous' | 'signature' | 'signatureOrSystem';
}

export interface AndroidManifest {
  packageName: string;
  versionCode: number;
  versionName: string;
  minSdkVersion: number;
  targetSdkVersion: number;
  permissions: ManifestPermission[];
  activities: ManifestActivity[];
  services: ManifestService[];
  receivers: ManifestReceiver[];
}

export interface ManifestActivity {
  name: string;
  exported: boolean;
  intentFilters: IntentFilter[];
  launchMode?: string;
  screenOrientation?: string;
}

export interface ManifestService {
  name: string;
  exported: boolean;
  enabled: boolean;
}

export interface ManifestReceiver {
  name: string;
  exported: boolean;
  enabled: boolean;
  intentFilters: IntentFilter[];
}

export interface IntentFilter {
  actions: string[];
  categories: string[];
  dataSchemes: string[];
}

export interface ErrorAnalysis {
  originalError: BuildError;
  errorType: 'compilation' | 'dependency' | 'configuration' | 'resource' | 'manifest' | 'gradle' | 'unknown';
  suggestedFix: string;
  confidence: number; // 0-1 scale
  requiredActions: FixAction[];
}

export interface FixAction {
  type: 'file_edit' | 'file_create' | 'file_delete' | 'dependency_add' | 'gradle_sync' | 'clean_build';
  description: string;
  file?: string;
  content?: string;
  lineNumber?: number;
  dependency?: string;
}

// Template variables that can be used in project scaffolding
export interface TemplateVariables {
  PROJECT_NAME: string;
  PACKAGE_NAME: string;
  ACTIVITY_NAME: string;
  LAYOUT_NAME: string;
  MIN_SDK: string;
  TARGET_SDK: string;
  COMPILE_SDK: string;
  VERSION_CODE: string;
  VERSION_NAME: string;
  USE_ANDROIDX: boolean;
  LANGUAGE: 'java' | 'kotlin';
  CURRENT_DATE: string;
  AUTHOR: string;
}
