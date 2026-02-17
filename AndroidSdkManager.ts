/**
 * Android SDK Manager Service
 * Handles downloading, installing, and managing Android SDK components
 */

import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { execSync, spawn } from 'child_process';
import fetch from 'node-fetch';
import tar from 'tar';
import yauzl from 'yauzl';
import { ANDROID_SDK, JDK_CONFIG } from '../constants.js';
import type { AndroidSdkComponent, AndroidSdkConfig } from '../types.js';
import chalk from 'chalk';
import ora from 'ora';

export class AndroidSdkManager {
  private sdkRoot: string;
  private spinner = ora();

  constructor(sdkRoot?: string) {
    this.sdkRoot = sdkRoot || ANDROID_SDK.DEFAULT_PATHS.SDK_ROOT;
  }

  /**
   * Initialize Android SDK - downloads and installs if not present
   */
  async initializeSdk(): Promise<AndroidSdkConfig> {
    this.spinner.start('Initializing Android SDK...');

    try {
      // Ensure directories exist
      await this.createDirectories();

      // Install JDK if needed
      await this.ensureJdk();

      // Install command line tools if needed
      await this.ensureCommandLineTools();

      // Install essential SDK components
      await this.installEssentialComponents();

      // Verify installation
      const config = await this.getSdkConfig();
      
      this.spinner.succeed('Android SDK initialized successfully!');
      return config;
    } catch (error) {
      this.spinner.fail(`SDK initialization failed: ${error}`);
      throw error;
    }
  }

  /**
   * Get current SDK configuration
   */
  async getSdkConfig(): Promise<AndroidSdkConfig> {
    const components = await this.listInstalledComponents();
    
    return {
      sdkPath: this.sdkRoot,
      javaHome: process.env.JAVA_HOME || path.join(ANDROID_SDK.DEFAULT_PATHS.JDK_HOME, 'bin'),
      components
    };
  }

  /**
   * Create necessary directories
   */
  private async createDirectories(): Promise<void> {
    const dirs = [
      this.sdkRoot,
      path.join(this.sdkRoot, 'cmdline-tools'),
      path.join(this.sdkRoot, 'platforms'),
      path.join(this.sdkRoot, 'build-tools'),
      path.join(this.sdkRoot, 'platform-tools'),
      ANDROID_SDK.DEFAULT_PATHS.JDK_HOME,
      ANDROID_SDK.DEFAULT_PATHS.AVD_ROOT
    ];

    for (const dir of dirs) {
      await fs.ensureDir(dir);
    }
  }

  /**
   * Ensure JDK is installed
   */
  private async ensureJdk(): Promise<void> {
    const jdkPath = ANDROID_SDK.DEFAULT_PATHS.JDK_HOME;
    const javaBin = path.join(jdkPath, 'bin', 'java');

    if (await fs.pathExists(javaBin)) {
      return;
    }

    this.spinner.text = 'Installing JDK 17...';
    
    const platform = os.platform();
    const downloadUrl = JDK_CONFIG.DOWNLOAD_URLS[platform as keyof typeof JDK_CONFIG.DOWNLOAD_URLS];
    
    if (!downloadUrl) {
      throw new Error(`Unsupported platform: ${platform}`);
    }

    // Download JDK
    const tempFile = path.join(os.tmpdir(), `jdk.${platform === 'win32' ? 'zip' : 'tar.gz'}`);
    await this.downloadFile(downloadUrl, tempFile);

    // Extract JDK
    if (platform === 'win32') {
      await this.extractZip(tempFile, jdkPath);
    } else {
      await this.extractTarGz(tempFile, jdkPath);
    }

    // Set JAVA_HOME environment variable
    process.env.JAVA_HOME = jdkPath;

    // Cleanup
    await fs.remove(tempFile);
  }

  /**
   * Ensure Android command line tools are installed
   */
  private async ensureCommandLineTools(): Promise<void> {
    const toolsPath = path.join(this.sdkRoot, 'cmdline-tools', 'latest');
    const sdkManagerPath = path.join(toolsPath, 'bin', 'sdkmanager');

    if (await fs.pathExists(sdkManagerPath)) {
      return;
    }

    this.spinner.text = 'Installing Android command line tools...';
    
    const platform = os.platform();
    const downloadUrl = ANDROID_SDK.COMMAND_LINE_TOOLS_URL[platform as keyof typeof ANDROID_SDK.COMMAND_LINE_TOOLS_URL];
    
    if (!downloadUrl) {
      throw new Error(`Unsupported platform: ${platform}`);
    }

    // Download command line tools
    const tempFile = path.join(os.tmpdir(), 'cmdline-tools.zip');
    await this.downloadFile(downloadUrl, tempFile);

    // Extract to temporary location
    const tempDir = path.join(os.tmpdir(), 'cmdline-tools-temp');
    await this.extractZip(tempFile, tempDir);

    // Move to correct location
    const extractedPath = path.join(tempDir, 'cmdline-tools');
    await fs.move(extractedPath, toolsPath);

    // Cleanup
    await fs.remove(tempFile);
    await fs.remove(tempDir);
  }

  /**
   * Install essential SDK components
   */
  private async installEssentialComponents(): Promise<void> {
    const components = [
      `platforms;android-${ANDROID_SDK.COMPILE_SDK}`,
      `build-tools;${ANDROID_SDK.BUILD_TOOLS_VERSION}`,
      'platform-tools',
      'emulator'
    ];

    for (const component of components) {
      this.spinner.text = `Installing ${component}...`;
      await this.installSdkComponent(component);
    }
  }

  /**
   * Install a specific SDK component using sdkmanager
   */
  async installSdkComponent(component: string): Promise<void> {
    const sdkManagerPath = path.join(this.sdkRoot, 'cmdline-tools', 'latest', 'bin', 'sdkmanager');
    const env = {
      ...process.env,
      ANDROID_SDK_ROOT: this.sdkRoot,
      JAVA_HOME: ANDROID_SDK.DEFAULT_PATHS.JDK_HOME
    };

    try {
      execSync(`"${sdkManagerPath}" "${component}" --sdk_root="${this.sdkRoot}"`, {
        env,
        stdio: 'pipe',
        timeout: 300000 // 5 minutes timeout
      });
    } catch (error) {
      throw new Error(`Failed to install SDK component ${component}: ${error}`);
    }
  }

  /**
   * List installed SDK components
   */
  async listInstalledComponents(): Promise<AndroidSdkComponent[]> {
    const components: AndroidSdkComponent[] = [];

    // Check platforms
    const platformsDir = path.join(this.sdkRoot, 'platforms');
    if (await fs.pathExists(platformsDir)) {
      const platforms = await fs.readdir(platformsDir);
      for (const platform of platforms) {
        if (platform.startsWith('android-')) {
          components.push({
            type: 'platform',
            version: platform.replace('android-', ''),
            description: `Android API ${platform.replace('android-', '')}`,
            installed: true,
            path: path.join(platformsDir, platform)
          });
        }
      }
    }

    // Check build-tools
    const buildToolsDir = path.join(this.sdkRoot, 'build-tools');
    if (await fs.pathExists(buildToolsDir)) {
      const buildTools = await fs.readdir(buildToolsDir);
      for (const tool of buildTools) {
        components.push({
          type: 'build-tools',
          version: tool,
          description: `Android Build Tools ${tool}`,
          installed: true,
          path: path.join(buildToolsDir, tool)
        });
      }
    }

    // Check platform-tools (ADB)
    const platformToolsDir = path.join(this.sdkRoot, 'platform-tools');
    if (await fs.pathExists(platformToolsDir)) {
      components.push({
        type: 'platform-tools',
        version: 'latest',
        description: 'Android Platform Tools (ADB, fastboot, etc.)',
        installed: true,
        path: platformToolsDir
      });
    }

    return components;
  }

  /**
   * Get ADB path
   */
  getAdbPath(): string {
    const adbPath = path.join(this.sdkRoot, 'platform-tools', 'adb');
    return os.platform() === 'win32' ? `${adbPath}.exe` : adbPath;
  }

  /**
   * Download file with progress
   */
  private async downloadFile(url: string, outputPath: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Download failed: ${response.statusText}`);
    }

    const fileStream = fs.createWriteStream(outputPath);
    
    return new Promise((resolve, reject) => {
      response.body?.pipe(fileStream);
      response.body?.on('error', reject);
      fileStream.on('finish', resolve);
      fileStream.on('error', reject);
    });
  }

  /**
   * Extract ZIP file
   */
  private async extractZip(zipPath: string, outputDir: string): Promise<void> {
    return new Promise((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err) {
          reject(err);
          return;
        }

        zipfile!.readEntry();
        
        zipfile!.on('entry', async (entry) => {
          const outputPath = path.join(outputDir, entry.fileName);
          
          if (/\/$/.test(entry.fileName)) {
            // Directory
            await fs.ensureDir(outputPath);
            zipfile!.readEntry();
          } else {
            // File
            await fs.ensureDir(path.dirname(outputPath));
            
            zipfile!.openReadStream(entry, (err, readStream) => {
              if (err) {
                reject(err);
                return;
              }

              const writeStream = fs.createWriteStream(outputPath);
              readStream!.pipe(writeStream);
              
              writeStream.on('close', () => {
                zipfile!.readEntry();
              });
              
              writeStream.on('error', reject);
            });
          }
        });

        zipfile!.on('end', resolve);
        zipfile!.on('error', reject);
      });
    });
  }

  /**
   * Extract tar.gz file
   */
  private async extractTarGz(tarPath: string, outputDir: string): Promise<void> {
    await tar.x({
      file: tarPath,
      cwd: outputDir,
      strip: 1 // Remove top-level directory from archive
    });
  }

  /**
   * Check if SDK is properly initialized
   */
  async isInitialized(): Promise<boolean> {
    const requiredPaths = [
      path.join(this.sdkRoot, 'platform-tools', 'adb'),
      path.join(this.sdkRoot, 'cmdline-tools', 'latest', 'bin', 'sdkmanager'),
      path.join(this.sdkRoot, 'platforms', `android-${ANDROID_SDK.COMPILE_SDK}`),
      path.join(this.sdkRoot, 'build-tools', ANDROID_SDK.BUILD_TOOLS_VERSION)
    ];

    for (const requiredPath of requiredPaths) {
      if (!(await fs.pathExists(requiredPath))) {
        return false;
      }
    }

    return true;
  }
}
