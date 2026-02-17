/**
 * ADB Service
 * Handles all Android Debug Bridge operations
 */

import { spawn, execSync } from 'child_process';
import path from 'path';
import fs from 'fs-extra';
import { AndroidSdkManager } from './AndroidSdkManager.js';
import { ADB_CONFIG, LOGCAT_CONFIG } from '../constants.js';
import type { 
  AndroidDevice, 
  AdbCommand, 
  AdbResult, 
  DeployResult, 
  LogcatEntry 
} from '../types.js';

export class AdbService {
  private adbPath: string;
  private sdkManager: AndroidSdkManager;

  constructor(sdkManager: AndroidSdkManager) {
    this.sdkManager = sdkManager;
    this.adbPath = sdkManager.getAdbPath();
  }

  /**
   * Execute ADB command
   */
  async executeCommand(command: AdbCommand): Promise<AdbResult> {
    const { command: cmd, args, deviceId, timeout = ADB_CONFIG.DEFAULT_TIMEOUT } = command;
    
    let fullArgs = [cmd, ...args];
    if (deviceId) {
      fullArgs = ['-s', deviceId, ...fullArgs];
    }

    return new Promise((resolve) => {
      const process = spawn(this.adbPath, fullArgs, {
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout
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
          output: stdout.trim(),
          error: stderr.trim() || undefined,
          exitCode: code || 0,
          command: `${this.adbPath} ${fullArgs.join(' ')}`
        });
      });

      process.on('error', (error) => {
        resolve({
          success: false,
          output: '',
          error: error.message,
          exitCode: -1,
          command: `${this.adbPath} ${fullArgs.join(' ')}`
        });
      });
    });
  }

  /**
   * List connected Android devices
   */
  async listDevices(): Promise<AndroidDevice[]> {
    const result = await this.executeCommand({
      command: 'devices',
      args: ['-l']
    });

    if (!result.success) {
      throw new Error(`Failed to list devices: ${result.error}`);
    }

    const devices: AndroidDevice[] = [];
    const lines = result.output.split('\n').slice(1); // Skip "List of devices attached" header

    for (const line of lines) {
      if (line.trim() === '') continue;

      const parts = line.trim().split(/\s+/);
      if (parts.length < 2) continue;

      const [id, state, ...properties] = parts;
      const device: AndroidDevice = {
        id,
        state: state as AndroidDevice['state'],
        model: '',
        product: '',
        device: '',
        transport_id: ''
      };

      // Parse properties
      for (const prop of properties) {
        const [key, value] = prop.split(':');
        if (key && value) {
          switch (key) {
            case 'model':
              device.model = value;
              break;
            case 'product':
              device.product = value;
              break;
            case 'device':
              device.device = value;
              break;
            case 'transport_id':
              device.transport_id = value;
              break;
          }
        }
      }

      // Get additional device info if device is online
      if (device.state === 'device') {
        try {
          await this.enrichDeviceInfo(device);
        } catch (error) {
          console.warn(`Failed to get device info for ${device.id}: ${error}`);
        }
      }

      devices.push(device);
    }

    return devices;
  }

  /**
   * Enrich device information with system properties
   */
  private async enrichDeviceInfo(device: AndroidDevice): Promise<void> {
    const properties = [
      'ro.build.version.release', // Android version
      'ro.build.version.sdk',     // API level
      'ro.build.id',              // Build ID
      'ro.product.manufacturer',  // Manufacturer
      'ro.product.cpu.abi'        // CPU ABI
    ];

    for (const prop of properties) {
      try {
        const result = await this.executeCommand({
          command: 'shell',
          args: ['getprop', prop],
          deviceId: device.id
        });

        if (result.success && result.output) {
          const value = result.output.trim();
          switch (prop) {
            case 'ro.build.version.release':
              device.android_version = value;
              break;
            case 'ro.build.version.sdk':
              device.api_level = parseInt(value);
              break;
            case 'ro.build.id':
              device.build_id = value;
              break;
            case 'ro.product.manufacturer':
              device.manufacturer = value;
              break;
            case 'ro.product.cpu.abi':
              device.cpu_abi = value;
              break;
          }
        }
      } catch (error) {
        // Continue if one property fails
        continue;
      }
    }
  }

  /**
   * Install APK on device
   */
  async installApk(apkPath: string, deviceId?: string, replace = true): Promise<DeployResult> {
    if (!(await fs.pathExists(apkPath))) {
      return {
        success: false,
        deviceId: deviceId || 'unknown',
        packageName: 'unknown',
        error: `APK file not found: ${apkPath}`
      };
    }

    const args = replace ? ['-r', apkPath] : [apkPath];
    const result = await this.executeCommand({
      command: 'install',
      args,
      deviceId,
      timeout: ADB_CONFIG.INSTALL_TIMEOUT
    });

    const success = result.success && result.output.includes('Success');
    
    return {
      success,
      deviceId: deviceId || 'unknown',
      packageName: await this.getPackageNameFromApk(apkPath),
      error: success ? undefined : result.error || result.output
    };
  }

  /**
   * Uninstall app from device
   */
  async uninstallApp(packageName: string, deviceId?: string): Promise<DeployResult> {
    const result = await this.executeCommand({
      command: 'uninstall',
      args: [packageName],
      deviceId
    });

    const success = result.success && result.output.includes('Success');
    
    return {
      success,
      deviceId: deviceId || 'unknown',
      packageName,
      error: success ? undefined : result.error || result.output
    };
  }

  /**
   * Start an activity on device
   */
  async startActivity(packageName: string, activityName: string, deviceId?: string): Promise<DeployResult> {
    const fullActivityName = activityName.startsWith('.') 
      ? `${packageName}${activityName}` 
      : activityName;

    const startTime = Date.now();
    const result = await this.executeCommand({
      command: 'shell',
      args: ['am', 'start', '-n', `${packageName}/${fullActivityName}`],
      deviceId
    });

    const success = result.success && !result.output.includes('Error');
    const launchTime = success ? Date.now() - startTime : undefined;
    
    return {
      success,
      deviceId: deviceId || 'unknown',
      packageName,
      launchTime,
      error: success ? undefined : result.error || result.output
    };
  }

  /**
   * Stop an app on device
   */
  async stopApp(packageName: string, deviceId?: string): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'shell',
      args: ['am', 'force-stop', packageName],
      deviceId
    });
  }

  /**
   * Clear app data
   */
  async clearAppData(packageName: string, deviceId?: string): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'shell',
      args: ['pm', 'clear', packageName],
      deviceId
    });
  }

  /**
   * Get logcat entries
   */
  async getLogcat(
    deviceId?: string,
    filter = LOGCAT_CONFIG.DEFAULT_FILTER,
    count = 100
  ): Promise<LogcatEntry[]> {
    const result = await this.executeCommand({
      command: 'logcat',
      args: ['-d', '-t', count.toString(), `*:${filter}`],
      deviceId
    });

    if (!result.success) {
      throw new Error(`Failed to get logcat: ${result.error}`);
    }

    return this.parseLogcatOutput(result.output);
  }

  /**
   * Start logcat stream (for real-time monitoring)
   */
  startLogcatStream(
    deviceId?: string,
    filter = LOGCAT_CONFIG.DEFAULT_FILTER,
    callback?: (entry: LogcatEntry) => void
  ): () => void {
    const args = ['logcat', `*:${filter}`];
    if (deviceId) {
      args.unshift('-s', deviceId);
    }

    const process = spawn(this.adbPath, args, {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    process.stdout?.on('data', (data) => {
      const entries = this.parseLogcatOutput(data.toString());
      entries.forEach(entry => callback?.(entry));
    });

    // Return stop function
    return () => {
      process.kill();
    };
  }

  /**
   * Parse logcat output into structured entries
   */
  private parseLogcatOutput(output: string): LogcatEntry[] {
    const entries: LogcatEntry[] = [];
    const lines = output.split('\n');

    for (const line of lines) {
      if (line.trim() === '') continue;

      // Parse threadtime format: MM-dd HH:mm:ss.SSS PID TID LEVEL TAG: MESSAGE
      const match = line.match(/^(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3})\s+(\d+)\s+(\d+)\s+([VDIWEF])\s+([^:]+):\s*(.*)$/);
      
      if (match) {
        const [, timestamp, pid, tid, level, tag, message] = match;
        
        entries.push({
          timestamp,
          pid: parseInt(pid),
          tid: parseInt(tid),
          level: level as LogcatEntry['level'],
          tag: tag.trim(),
          message: message.trim()
        });
      }
    }

    return entries;
  }

  /**
   * Push file to device
   */
  async pushFile(localPath: string, remotePath: string, deviceId?: string): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'push',
      args: [localPath, remotePath],
      deviceId
    });
  }

  /**
   * Pull file from device
   */
  async pullFile(remotePath: string, localPath: string, deviceId?: string): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'pull',
      args: [remotePath, localPath],
      deviceId
    });
  }

  /**
   * Execute shell command on device
   */
  async executeShellCommand(command: string, deviceId?: string): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'shell',
      args: [command],
      deviceId
    });
  }

  /**
   * Get package name from APK file
   */
  private async getPackageNameFromApk(apkPath: string): Promise<string> {
    try {
      // Use aapt to get package name if available
      const buildToolsPath = path.join(this.sdkManager['sdkRoot'], 'build-tools');
      const buildToolsVersions = await fs.readdir(buildToolsPath);
      
      if (buildToolsVersions.length > 0) {
        const latestVersion = buildToolsVersions.sort().reverse()[0];
        const aaptPath = path.join(buildToolsPath, latestVersion, 'aapt');
        
        try {
          const output = execSync(`"${aaptPath}" dump badging "${apkPath}"`, { encoding: 'utf8' });
          const match = output.match(/package: name='([^']+)'/);
          return match ? match[1] : 'unknown';
        } catch (error) {
          // Fall back to filename-based guess
          return path.basename(apkPath, '.apk');
        }
      }
    } catch (error) {
      // Fall back to filename-based guess
      return path.basename(apkPath, '.apk');
    }

    return 'unknown';
  }

  /**
   * Check if ADB server is running
   */
  async isServerRunning(): Promise<boolean> {
    const result = await this.executeCommand({
      command: 'get-state',
      args: []
    });
    
    return result.success;
  }

  /**
   * Start ADB server
   */
  async startServer(): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'start-server',
      args: []
    });
  }

  /**
   * Kill ADB server
   */
  async killServer(): Promise<AdbResult> {
    return await this.executeCommand({
      command: 'kill-server',
      args: []
    });
  }
}
