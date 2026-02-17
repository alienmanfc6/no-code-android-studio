/**
 * Build Service
 * Handles building Android projects and analyzing build errors
 */

import { spawn, execSync } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import { AndroidSdkManager } from './AndroidSdkManager.js';
import { AdbService } from './AdbService.js';
import { GRADLE_CONFIG, ERROR_PATTERNS, FILE_PATTERNS } from '../constants.js';
import type { 
  BuildResult, 
  BuildError, 
  ErrorAnalysis, 
  FixAction,
  DeployResult,
  AndroidProject 
} from '../types.js';
import chalk from 'chalk';
import ora from 'ora';

export class BuildService {
  private sdkManager: AndroidSdkManager;
  private adbService: AdbService;
  private spinner = ora();

  constructor(sdkManager: AndroidSdkManager, adbService: AdbService) {
    this.sdkManager = sdkManager;
    this.adbService = adbService;
  }

  /**
   * Build Android project
   */
  async buildProject(
    projectPath: string, 
    buildType: 'debug' | 'release' = 'debug',
    clean = false
  ): Promise<BuildResult> {
    const startTime = Date.now();
    this.spinner.start(`Building project (${buildType})...`);

    try {
      // Ensure project has valid structure
      await this.validateProjectStructure(projectPath);

      // Set up environment
      const env = await this.setupBuildEnvironment();

      // Run clean if requested
      if (clean) {
        this.spinner.text = 'Cleaning project...';
        await this.runGradleTask(projectPath, ['clean'], env);
      }

      // Build the project
      this.spinner.text = `Building ${buildType} variant...`;
      const buildTask = buildType === 'debug' ? 'assembleDebug' : 'assembleRelease';
      const result = await this.runGradleTask(projectPath, [buildTask], env);

      const buildTime = Date.now() - startTime;
      const errors = this.parseBuildErrors(result.output + result.error);
      const warnings = this.parseBuildWarnings(result.output + result.error);

      // Find APK output
      const outputPath = await this.findApkOutput(projectPath, buildType);
      const apkSize = outputPath ? (await fs.stat(outputPath)).size : undefined;

      const buildResult: BuildResult = {
        success: result.success && errors.length === 0,
        outputPath,
        errors,
        warnings,
        buildTime,
        apkSize
      };

      if (buildResult.success) {
        this.spinner.succeed(`Build completed successfully in ${buildTime}ms`);
      } else {
        this.spinner.fail(`Build failed with ${errors.length} error(s)`);
      }

      return buildResult;
    } catch (error) {
      const buildTime = Date.now() - startTime;
      this.spinner.fail(`Build failed: ${error}`);
      
      return {
        success: false,
        errors: [{
          file: 'build',
          line: 0,
          column: 0,
          message: error instanceof Error ? error.message : String(error),
          severity: 'error'
        }],
        warnings: [],
        buildTime
      };
    }
  }

  /**
   * Build and deploy to device
   */
  async buildAndDeploy(
    projectPath: string,
    deviceId?: string,
    buildType: 'debug' | 'release' = 'debug',
    autoLaunch = true
  ): Promise<DeployResult> {
    // First build the project
    const buildResult = await this.buildProject(projectPath, buildType);
    
    if (!buildResult.success || !buildResult.outputPath) {
      return {
        success: false,
        deviceId: deviceId || 'unknown',
        packageName: 'unknown',
        error: `Build failed: ${buildResult.errors.map(e => e.message).join(', ')}`
      };
    }

    // Get package name from project
    const packageName = await this.getPackageName(projectPath);

    // Install APK
    const installResult = await this.adbService.installApk(
      buildResult.outputPath, 
      deviceId, 
      true // replace existing
    );

    if (!installResult.success) {
      return installResult;
    }

    // Launch app if requested
    if (autoLaunch) {
      const mainActivity = await this.getMainActivity(projectPath);
      const launchResult = await this.adbService.startActivity(
        packageName, 
        mainActivity, 
        deviceId
      );
      
      return launchResult;
    }

    return installResult;
  }

  /**
   * Analyze build errors and suggest fixes
   */
  async analyzeErrors(errors: BuildError[], projectPath: string): Promise<ErrorAnalysis[]> {
    const analyses: ErrorAnalysis[] = [];

    for (const error of errors) {
      const analysis = await this.analyzeError(error, projectPath);
      analyses.push(analysis);
    }

    return analyses;
  }

  /**
   * Auto-fix build errors
   */
  async autoFixErrors(analyses: ErrorAnalysis[], projectPath: string): Promise<void> {
    for (const analysis of analyses) {
      if (analysis.confidence > 0.8) { // Only apply high-confidence fixes
        await this.applyFixes(analysis.requiredActions, projectPath);
      }
    }
  }

  /**
   * Run Gradle task
   */
  private async runGradleTask(
    projectPath: string, 
    tasks: string[], 
    env: Record<string, string>
  ): Promise<{ success: boolean; output: string; error: string }> {
    const gradlewPath = path.join(projectPath, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
    
    // Ensure gradlew is executable
    if (process.platform !== 'win32') {
      await fs.chmod(gradlewPath, '755');
    }

    return new Promise((resolve) => {
      const process = spawn(gradlewPath, tasks, {
        cwd: projectPath,
        env: { ...process.env, ...env },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      process.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      process.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      process.on('close', (code) => {
        resolve({
          success: code === 0,
          output: stdout,
          error: stderr
        });
      });

      process.on('error', (error) => {
        resolve({
          success: false,
          output: stdout,
          error: error.message
        });
      });
    });
  }

  /**
   * Set up build environment
   */
  private async setupBuildEnvironment(): Promise<Record<string, string>> {
    const sdkConfig = await this.sdkManager.getSdkConfig();
    
    return {
      ANDROID_SDK_ROOT: sdkConfig.sdkPath,
      ANDROID_HOME: sdkConfig.sdkPath,
      JAVA_HOME: sdkConfig.javaHome,
      GRADLE_OPTS: GRADLE_CONFIG.JVM_ARGS.join(' ')
    };
  }

  /**
   * Validate project structure
   */
  private async validateProjectStructure(projectPath: string): Promise<void> {
    const requiredFiles = [
      'build.gradle',
      'settings.gradle',
      'app/build.gradle',
      'app/src/main/AndroidManifest.xml'
    ];

    for (const file of requiredFiles) {
      const filePath = path.join(projectPath, file);
      if (!(await fs.pathExists(filePath))) {
        throw new Error(`Missing required file: ${file}`);
      }
    }
  }

  /**
   * Parse build errors from output
   */
  private parseBuildErrors(output: string): BuildError[] {
    const errors: BuildError[] = [];
    const lines = output.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Java/Kotlin compilation errors
      const errorMatch = line.match(/^(.+):(\d+): error: (.+)$/);
      if (errorMatch) {
        const [, file, lineNum, message] = errorMatch;
        errors.push({
          file: file.trim(),
          line: parseInt(lineNum),
          column: 0,
          message: message.trim(),
          severity: 'error'
        });
        continue;
      }

      // Gradle errors
      const gradleErrorMatch = line.match(/^> (.+)$/);
      if (gradleErrorMatch && line.includes('error')) {
        errors.push({
          file: 'build.gradle',
          line: 0,
          column: 0,
          message: gradleErrorMatch[1].trim(),
          severity: 'error'
        });
        continue;
      }

      // Resource errors
      const resourceErrorMatch = line.match(/^(.+\.xml):(\d+):(\d+): error: (.+)$/);
      if (resourceErrorMatch) {
        const [, file, lineNum, column, message] = resourceErrorMatch;
        errors.push({
          file: file.trim(),
          line: parseInt(lineNum),
          column: parseInt(column),
          message: message.trim(),
          severity: 'error'
        });
        continue;
      }

      // Manifest errors
      if (line.includes('AndroidManifest.xml') && line.includes('error')) {
        errors.push({
          file: 'AndroidManifest.xml',
          line: 0,
          column: 0,
          message: line.trim(),
          severity: 'error'
        });
      }
    }

    return errors;
  }

  /**
   * Parse build warnings from output
   */
  private parseBuildWarnings(output: string): string[] {
    const warnings: string[] = [];
    const lines = output.split('\n');

    for (const line of lines) {
      if (line.includes('warning:') || line.includes('WARNING')) {
        warnings.push(line.trim());
      }
    }

    return warnings;
  }

  /**
   * Find APK output file
   */
  private async findApkOutput(projectPath: string, buildType: string): Promise<string | undefined> {
    const outputDir = path.join(projectPath, 'app', 'build', 'outputs', 'apk', buildType);
    
    if (!(await fs.pathExists(outputDir))) {
      return undefined;
    }

    const files = await fs.readdir(outputDir);
    const apkFile = files.find(file => file.endsWith('.apk'));
    
    return apkFile ? path.join(outputDir, apkFile) : undefined;
  }

  /**
   * Get package name from project
   */
  private async getPackageName(projectPath: string): Promise<string> {
    const manifestPath = path.join(projectPath, 'app', 'src', 'main', 'AndroidManifest.xml');
    
    try {
      const manifestContent = await fs.readFile(manifestPath, 'utf8');
      const packageMatch = manifestContent.match(/package="([^"]+)"/);
      return packageMatch ? packageMatch[1] : 'unknown';
    } catch (error) {
      return 'unknown';
    }
  }

  /**
   * Get main activity from manifest
   */
  private async getMainActivity(projectPath: string): Promise<string> {
    const manifestPath = path.join(projectPath, 'app', 'src', 'main', 'AndroidManifest.xml');
    
    try {
      const manifestContent = await fs.readFile(manifestPath, 'utf8');
      const activityMatch = manifestContent.match(/<activity[^>]+android:name="([^"]+)"[^>]*>/);
      return activityMatch ? activityMatch[1] : '.MainActivity';
    } catch (error) {
      return '.MainActivity';
    }
  }

  /**
   * Analyze individual error
   */
  private async analyzeError(error: BuildError, projectPath: string): Promise<ErrorAnalysis> {
    let errorType: ErrorAnalysis['errorType'] = 'unknown';
    let suggestedFix = 'Unknown error, please check the build output';
    let confidence = 0.1;
    let requiredActions: FixAction[] = [];

    const message = error.message.toLowerCase();

    // Check compilation errors
    for (const pattern of ERROR_PATTERNS.COMPILATION) {
      if (pattern.pattern.test(error.message)) {
        errorType = 'compilation';
        suggestedFix = pattern.suggestion;
        confidence = 0.7;
        requiredActions = await this.generateCompilationFixes(error, projectPath);
        break;
      }
    }

    // Check dependency errors
    if (errorType === 'unknown') {
      for (const pattern of ERROR_PATTERNS.DEPENDENCY) {
        if (pattern.pattern.test(error.message)) {
          errorType = 'dependency';
          suggestedFix = pattern.suggestion;
          confidence = 0.8;
          requiredActions = await this.generateDependencyFixes(error, projectPath);
          break;
        }
      }
    }

    // Check Gradle errors
    if (errorType === 'unknown') {
      for (const pattern of ERROR_PATTERNS.GRADLE) {
        if (pattern.pattern.test(error.message)) {
          errorType = 'gradle';
          suggestedFix = pattern.suggestion;
          confidence = 0.9;
          requiredActions = await this.generateGradleFixes(error, projectPath);
          break;
        }
      }
    }

    return {
      originalError: error,
      errorType,
      suggestedFix,
      confidence,
      requiredActions
    };
  }

  /**
   * Generate compilation fixes
   */
  private async generateCompilationFixes(error: BuildError, projectPath: string): Promise<FixAction[]> {
    const actions: FixAction[] = [];

    if (error.message.includes('cannot find symbol')) {
      actions.push({
        type: 'file_edit',
        description: 'Add missing import statement',
        file: error.file
      });
    }

    if (error.message.includes('package') && error.message.includes('does not exist')) {
      const packageMatch = error.message.match(/package (.*) does not exist/);
      if (packageMatch) {
        const packageName = packageMatch[1];
        actions.push({
          type: 'dependency_add',
          description: `Add dependency for package ${packageName}`,
          dependency: packageName
        });
      }
    }

    return actions;
  }

  /**
   * Generate dependency fixes
   */
  private async generateDependencyFixes(error: BuildError, projectPath: string): Promise<FixAction[]> {
    const actions: FixAction[] = [];

    actions.push({
      type: 'gradle_sync',
      description: 'Sync Gradle project'
    });

    return actions;
  }

  /**
   * Generate Gradle fixes
   */
  private async generateGradleFixes(error: BuildError, projectPath: string): Promise<FixAction[]> {
    const actions: FixAction[] = [];

    if (error.message.includes('gradle') && error.message.includes('version')) {
      actions.push({
        type: 'file_edit',
        description: 'Update Gradle wrapper version',
        file: path.join(projectPath, 'gradle', 'wrapper', 'gradle-wrapper.properties'),
        content: `distributionUrl=${GRADLE_CONFIG.DISTRIBUTION_URL}`
      });
    }

    return actions;
  }

  /**
   * Apply fixes to project
   */
  private async applyFixes(actions: FixAction[], projectPath: string): Promise<void> {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'file_edit':
            if (action.file && action.content) {
              await this.editFile(action.file, action.content, action.lineNumber);
            }
            break;
          case 'file_create':
            if (action.file && action.content) {
              await fs.writeFile(action.file, action.content, 'utf8');
            }
            break;
          case 'file_delete':
            if (action.file) {
              await fs.remove(action.file);
            }
            break;
          case 'dependency_add':
            if (action.dependency) {
              await this.addDependency(projectPath, action.dependency);
            }
            break;
          case 'gradle_sync':
            await this.runGradleTask(projectPath, ['--refresh-dependencies'], await this.setupBuildEnvironment());
            break;
          case 'clean_build':
            await this.runGradleTask(projectPath, ['clean'], await this.setupBuildEnvironment());
            break;
        }
      } catch (error) {
        console.warn(`Failed to apply fix: ${action.description}`, error);
      }
    }
  }

  /**
   * Edit file at specific line
   */
  private async editFile(filePath: string, content: string, lineNumber?: number): Promise<void> {
    if (lineNumber) {
      const fileContent = await fs.readFile(filePath, 'utf8');
      const lines = fileContent.split('\n');
      lines[lineNumber - 1] = content;
      await fs.writeFile(filePath, lines.join('\n'), 'utf8');
    } else {
      await fs.writeFile(filePath, content, 'utf8');
    }
  }

  /**
   * Add dependency to build.gradle
   */
  private async addDependency(projectPath: string, dependency: string): Promise<void> {
    const buildGradlePath = path.join(projectPath, 'app', 'build.gradle');
    const content = await fs.readFile(buildGradlePath, 'utf8');
    
    const dependencyLine = `    implementation '${dependency}'`;
    const dependenciesStart = content.indexOf('dependencies {');
    
    if (dependenciesStart !== -1) {
      const insertPosition = content.indexOf('\n', dependenciesStart) + 1;
      const newContent = content.slice(0, insertPosition) + 
                        dependencyLine + '\n' + 
                        content.slice(insertPosition);
      
      await fs.writeFile(buildGradlePath, newContent, 'utf8');
    }
  }
}
