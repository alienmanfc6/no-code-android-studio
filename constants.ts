/**
 * Constants for Android MCP Server
 */

import path from 'path';
import os from 'os';

// Android SDK Configuration
export const ANDROID_SDK = {
  // Latest stable versions as of 2025
  COMPILE_SDK: 35,
  TARGET_SDK: 35,
  MIN_SDK: 24, // Android 7.0+ (covers 95% of devices)
  BUILD_TOOLS_VERSION: '35.0.0',
  GRADLE_VERSION: '8.7',
  AGP_VERSION: '8.7.0', // Android Gradle Plugin
  KOTLIN_VERSION: '1.9.22',
  
  // Download URLs
  COMMAND_LINE_TOOLS_URL: {
    linux: 'https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip',
    darwin: 'https://dl.google.com/android/repository/commandlinetools-mac-11076708_latest.zip',
    win32: 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip'
  },
  
  // Platform tools (includes adb)
  PLATFORM_TOOLS_VERSION: '35.0.1',
  
  // Default installation paths
  DEFAULT_PATHS: {
    SDK_ROOT: path.join(os.homedir(), '.android-mcp', 'sdk'),
    NDK_ROOT: path.join(os.homedir(), '.android-mcp', 'ndk'),
    AVD_ROOT: path.join(os.homedir(), '.android-mcp', 'avd'),
    GRADLE_HOME: path.join(os.homedir(), '.android-mcp', 'gradle'),
    JDK_HOME: path.join(os.homedir(), '.android-mcp', 'jdk')
  }
};

// ADB Configuration
export const ADB_CONFIG = {
  DEFAULT_TIMEOUT: 30000, // 30 seconds
  INSTALL_TIMEOUT: 120000, // 2 minutes
  LOGCAT_BUFFER_SIZE: 1000,
  DEFAULT_PORT: 5037,
  
  // Common ADB commands
  COMMANDS: {
    LIST_DEVICES: ['devices', '-l'],
    INSTALL_APK: ['install', '-r'], // -r for replace
    UNINSTALL_APK: ['uninstall'],
    START_ACTIVITY: ['shell', 'am', 'start'],
    STOP_APP: ['shell', 'am', 'force-stop'],
    CLEAR_APP_DATA: ['shell', 'pm', 'clear'],
    GET_DEVICE_INFO: ['shell', 'getprop'],
    LOGCAT: ['logcat'],
    PUSH_FILE: ['push'],
    PULL_FILE: ['pull'],
    SHELL: ['shell']
  }
};

// Project Templates
export const PROJECT_TEMPLATES = {
  EMPTY_ACTIVITY: {
    type: 'empty_activity',
    name: 'Empty Activity',
    description: 'Creates a blank activity with a single screen'
  },
  BASIC_ACTIVITY: {
    type: 'basic_activity',
    name: 'Basic Activity',
    description: 'Creates an activity with a app bar and floating action button'
  },
  BOTTOM_NAVIGATION: {
    type: 'bottom_navigation',
    name: 'Bottom Navigation Activity',
    description: 'Creates an activity with bottom navigation between fragments'
  },
  FRAGMENT_LIST: {
    type: 'fragment_list',
    name: 'Fragment + List',
    description: 'Creates a master-detail flow with a list of items'
  },
  NAVIGATION_DRAWER: {
    type: 'navigation_drawer',
    name: 'Navigation Drawer Activity',
    description: 'Creates an activity with a navigation drawer'
  },
  TABBED_ACTIVITY: {
    type: 'tabbed_activity',
    name: 'Tabbed Activity',
    description: 'Creates an activity with tabs using ViewPager2'
  }
} as const;

// Gradle Configuration
export const GRADLE_CONFIG = {
  WRAPPER_VERSION: '8.7',
  DISTRIBUTION_URL: 'https://services.gradle.org/distributions/gradle-8.7-bin.zip',
  JVM_ARGS: [
    '-Xmx4g',
    '-Dfile.encoding=UTF-8',
    '-Duser.country=US',
    '-Duser.language=en',
    '-Duser.variant',
    '-XX:+HeapDumpOnOutOfMemoryError'
  ]
};

// Common Android dependencies
export const COMMON_DEPENDENCIES = {
  ANDROIDX_CORE: 'androidx.core:core-ktx:1.12.0',
  ANDROIDX_APPCOMPAT: 'androidx.appcompat:appcompat:1.6.1',
  MATERIAL: 'com.google.android.material:material:1.11.0',
  CONSTRAINT_LAYOUT: 'androidx.constraintlayout:constraintlayout:2.1.4',
  ACTIVITY_KTX: 'androidx.activity:activity-ktx:1.8.2',
  FRAGMENT_KTX: 'androidx.fragment:fragment-ktx:1.6.2',
  NAVIGATION_FRAGMENT: 'androidx.navigation:navigation-fragment-ktx:2.7.6',
  NAVIGATION_UI: 'androidx.navigation:navigation-ui-ktx:2.7.6',
  LIFECYCLE_VIEWMODEL: 'androidx.lifecycle:lifecycle-viewmodel-ktx:2.7.0',
  LIFECYCLE_LIVEDATA: 'androidx.lifecycle:lifecycle-livedata-ktx:2.7.0',
  ROOM_RUNTIME: 'androidx.room:room-runtime:2.6.1',
  ROOM_KTX: 'androidx.room:room-ktx:2.6.1',
  ROOM_COMPILER: 'androidx.room:room-compiler:2.6.1',
  
  // Testing
  JUNIT: 'junit:junit:4.13.2',
  ANDROIDX_JUNIT: 'androidx.test.ext:junit:1.1.5',
  ESPRESSO_CORE: 'androidx.test.espresso:espresso-core:3.5.1'
};

// Build error patterns and fixes
export const ERROR_PATTERNS = {
  COMPILATION: [
    {
      pattern: /cannot find symbol/i,
      type: 'compilation',
      suggestion: 'Check imports and class/method names'
    },
    {
      pattern: /package (.*) does not exist/i,
      type: 'compilation',
      suggestion: 'Add missing dependency or check import statement'
    }
  ],
  DEPENDENCY: [
    {
      pattern: /could not resolve dependency/i,
      type: 'dependency',
      suggestion: 'Check repository URLs and dependency versions'
    },
    {
      pattern: /failed to resolve.*version/i,
      type: 'dependency',
      suggestion: 'Update dependency version or check repository'
    }
  ],
  GRADLE: [
    {
      pattern: /gradle sync failed/i,
      type: 'gradle',
      suggestion: 'Run gradle sync and check build.gradle files'
    },
    {
      pattern: /minimum supported gradle version/i,
      type: 'gradle',
      suggestion: 'Update gradle wrapper version'
    }
  ]
};

// File paths and extensions
export const FILE_PATTERNS = {
  JAVA_FILES: /\.java$/,
  KOTLIN_FILES: /\.kt$/,
  XML_FILES: /\.xml$/,
  GRADLE_FILES: /build\.gradle(\.kts)?$/,
  MANIFEST_FILE: 'AndroidManifest.xml',
  PROGUARD_FILES: /proguard.*\.pro$/
};

// Common Android permissions
export const ANDROID_PERMISSIONS = {
  INTERNET: 'android.permission.INTERNET',
  ACCESS_NETWORK_STATE: 'android.permission.ACCESS_NETWORK_STATE',
  WRITE_EXTERNAL_STORAGE: 'android.permission.WRITE_EXTERNAL_STORAGE',
  READ_EXTERNAL_STORAGE: 'android.permission.READ_EXTERNAL_STORAGE',
  CAMERA: 'android.permission.CAMERA',
  ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION',
  ACCESS_COARSE_LOCATION: 'android.permission.ACCESS_COARSE_LOCATION',
  RECORD_AUDIO: 'android.permission.RECORD_AUDIO',
  CALL_PHONE: 'android.permission.CALL_PHONE',
  SEND_SMS: 'android.permission.SEND_SMS',
  READ_CONTACTS: 'android.permission.READ_CONTACTS',
  WRITE_CONTACTS: 'android.permission.WRITE_CONTACTS'
};

// Logcat configuration
export const LOGCAT_CONFIG = {
  DEFAULT_FILTER: 'D',
  BUFFER_MODES: ['main', 'system', 'radio', 'events', 'crash'],
  FORMAT_OPTIONS: ['brief', 'process', 'tag', 'raw', 'time', 'threadtime', 'long'],
  DEFAULT_FORMAT: 'threadtime'
};

// JDK Configuration
export const JDK_CONFIG = {
  VERSION: '17', // Required for AGP 8.0+
  DOWNLOAD_URLS: {
    linux: 'https://download.java.net/java/GA/jdk17.0.2/dfd4a8d0985749f896bed50d7138ee7f/8/GPL/openjdk-17.0.2_linux-x64_bin.tar.gz',
    darwin: 'https://download.java.net/java/GA/jdk17.0.2/dfd4a8d0985749f896bed50d7138ee7f/8/GPL/openjdk-17.0.2_macos-x64_bin.tar.gz',
    win32: 'https://download.java.net/java/GA/jdk17.0.2/dfd4a8d0985749f896bed50d7138ee7f/8/GPL/openjdk-17.0.2_windows-x64_bin.zip'
  }
};
