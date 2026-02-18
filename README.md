# Android MCP Server

A comprehensive **Model Context Protocol (MCP)** server that provides AI coding agents with complete Android development capabilities. This plugin eliminates the need to manually install Android SDK, ADB, or any development tools by bundling everything required for Android app development.

## 🎯 **Perfect for OpenCode Users**

This MCP server is designed specifically for AI coding agents like **OpenCode**, **Claude Code**, and similar tools. It provides a complete Android development environment without requiring Android Studio or manual SDK setup.

## 🚀 **Key Features**

### 📦 **Bundled Dependencies**
- **Android SDK** with latest platform tools
- **ADB (Android Debug Bridge)** for device management
- **Build tools** and **platform APIs**
- **JDK 17** for compilation
- **Gradle wrapper** for build automation

### 🏗️ **Project Scaffolding**
- Create boilerplate Android projects (like Android Studio wizard)
- Multiple project templates (Empty Activity, Navigation, Tabs, etc.)
- Support for **Java** and **Kotlin**
- **AndroidX** libraries integration
- Automatic **build.gradle** and **manifest** generation

### 🔨 **Build & Deploy**
- Build APKs with **debug** and **release** variants
- **One-click deployment** to connected devices
- Automatic app launching after installation
- **Gradle sync** and **dependency management**

### 📱 **Device Management**
- List connected Android devices and emulators
- Install/uninstall APK files
- Start/stop applications
- File transfer (push/pull files)
- Clear app data and caches

### 🐛 **Debug Tools**
- **Logcat** integration with filtering
- Real-time log streaming
- **Build error analysis** with AI-powered suggestions
- **Automatic error fixing** for common issues

### 🤖 **Intelligent Error Resolution**
- Parses build errors and suggests fixes
- Automatically applies high-confidence fixes
- Handles common issues like missing dependencies, Gradle problems, and compilation errors

## 📋 **Installation**

### For OpenCode Users

1. **Install the plugin:**
   ```bash
   npm install -g no-code-android-studio
   ```

2. **Add to your OpenCode configuration:**
   ```json
   {
     "mcpServers": {
       "android-dev": {
         "command": "no-code-android-studio",
         "args": ["--stdio"]
       }
     }
   }
   ```

3. **Initialize Android SDK:**
   ```
   /initialize_android_sdk
   ```

### Manual Installation

```bash
git clone https://github.com/your-org/no-code-android-studio
cd no-code-android-studio
npm install
npm run build
npm start -- --stdio
```

## 🛠️ **Available Tools**

### **SDK Management**
- `initialize_android_sdk` - Download and install Android SDK with all components
- `get_android_sdk_info` - Get SDK installation information
- `install_sdk_component` - Install specific SDK components

### **Project Creation**
- `create_android_project` - Create new Android project with boilerplate code
- `get_android_project_info` - Get project details and configuration
- `add_android_dependency` - Add Gradle dependencies
- `update_android_gradle` - Update Gradle and AGP versions

### **Build & Deployment**
- `build_android_project` - Compile Android project and generate APK
- `build_and_deploy_android_app` - Build and deploy to device (like "Run" button)
- `install_android_apk` - Install APK file to device
- `analyze_android_build_errors` - Analyze build errors and suggest fixes
- `auto_fix_android_build_errors` - Automatically fix build errors

### **Device Management**
- `list_android_devices` - List connected devices with details
- `start_android_app` - Launch app on device
- `stop_android_app` - Force stop running app
- `uninstall_android_app` - Remove app from device
- `clear_android_app_data` - Clear app data and cache

### **File Operations**
- `push_file_to_android` - Upload file to device
- `pull_file_from_android` - Download file from device
- `execute_adb_command` - Run custom ADB commands

### **Debugging**
- `get_android_logcat` - Retrieve device logs with filtering
- `start_android_logcat_stream` - Real-time log monitoring

## 📚 **Usage Examples**

### **Complete Workflow Example**

```typescript
// 1. Initialize Android development environment
await initialize_android_sdk({ force: false });

// 2. Create a new Android project
const project = await create_android_project({
  name: "MyAwesomeApp",
  packageName: "com.example.myawesomeapp", 
  language: "kotlin",
  template: "basic_activity",
  minSdk: 24,
  targetSdk: 35,
  outputPath: "./projects"
});

// 3. Check connected devices
const devices = await list_android_devices({ includeOffline: false });

// 4. Build and deploy to device
const result = await build_and_deploy_android_app({
  projectPath: "./projects/MyAwesomeApp",
  deviceId: devices[0].id,
  buildType: "debug",
  autoLaunch: true
});

// 5. Monitor logs
const logs = await get_android_logcat({
  deviceId: devices[0].id,
  filter: "D",
  count: 50,
  packageName: "com.example.myawesomeapp"
});
```

### **Error Analysis and Auto-Fix**

```typescript
// Analyze build errors
const analysis = await analyze_android_build_errors({
  projectPath: "./projects/MyAwesomeApp"
});

// Automatically fix high-confidence issues
await auto_fix_android_build_errors({
  projectPath: "./projects/MyAwesomeApp",
  confidenceThreshold: 0.8
});

// Try building again
const buildResult = await build_android_project({
  projectPath: "./projects/MyAwesomeApp",
  buildType: "debug",
  clean: true
});
```

## 🎨 **Project Templates**

The server supports multiple Android project templates:

- **Empty Activity** - Blank activity with basic layout
- **Basic Activity** - Activity with app bar and floating action button
- **Bottom Navigation** - Navigation between multiple fragments
- **Navigation Drawer** - Slide-out navigation menu
- **Tabbed Activity** - ViewPager2 with tab navigation
- **Fragment + List** - Master-detail list interface

## 🔧 **Configuration**

### **Default Settings**
- **Compile SDK:** Android 35 (latest)
- **Target SDK:** Android 35
- **Min SDK:** Android 24 (covers 95% of devices)
- **Build Tools:** 35.0.0
- **Gradle:** 8.7
- **JDK:** 17 (required for latest AGP)

### **Paths**
- **SDK Root:** `~/.android-mcp/sdk`
- **JDK Home:** `~/.android-mcp/jdk`
- **Gradle Home:** `~/.android-mcp/gradle`

## 🐛 **Intelligent Error Fixing**

The plugin can automatically detect and fix common Android development issues:

### **Compilation Errors**
- Missing import statements
- Undefined symbols and methods
- Package resolution issues

### **Dependency Problems**
- Version conflicts
- Missing repositories
- Gradle sync failures

### **Configuration Issues**
- Gradle version mismatches
- Android Gradle Plugin compatibility
- SDK component problems

### **Example Auto-Fixes**
```
❌ Error: Package com.example.utils does not exist
✅ Fix: Added missing dependency 'com.example:utils:1.0.0'

❌ Error: Minimum supported Gradle version is 8.7
✅ Fix: Updated gradle-wrapper.properties to use Gradle 8.7

❌ Error: Cannot resolve symbol 'ActivityCompat'  
✅ Fix: Added import 'androidx.core.app.ActivityCompat'
```

## 🚀 **Transport Options**

### **Stdio Transport** (Default - for OpenCode/Claude Code)
```bash
no-code-android-studio --stdio
```

### **HTTP Transport** (for web clients)
```bash
no-code-android-studio --http 3000
```

## 📊 **Benefits for AI Agents**

1. **Zero Setup** - No manual Android Studio or SDK installation
2. **Complete Workflow** - From project creation to deployment
3. **Error Recovery** - Intelligent error analysis and auto-fixing
4. **Real Device Testing** - Deploy and debug on physical devices
5. **Professional Output** - Production-ready Android applications

## 🔗 **Integration with OpenCode**

This plugin is designed to work seamlessly with OpenCode and similar AI coding agents:

```bash
# Install globally
npm install -g no-code-android-studio

# Add to OpenCode config
echo '{
  "mcpServers": {
    "android-dev": {
      "command": "no-code-android-studio", 
      "args": ["--stdio"]
    }
  }
}' > ~/.opencode/config.json

# Start OpenCode and initialize Android SDK
opencode
> /initialize_android_sdk
```

## 📝 **Requirements**

- **Node.js** 18+ (for running the MCP server)
- **5GB disk space** (for Android SDK components)
- **USB debugging enabled** Android device (for deployment)
- **Internet connection** (for initial SDK download)

## 🤝 **Contributing**

This plugin fills a significant gap in the AI coding ecosystem by providing complete Android development capabilities. Contributions are welcome!

### **Priority Features**
- Android emulator management
- Automated testing integration  
- Kotlin Multiplatform support
- CI/CD pipeline generation
- Performance profiling tools

## 📄 **License**

MIT License - feel free to use in your projects!

---

**Transform your AI coding agent into a complete Android development environment!** 🤖📱

Perfect for developers who want to leverage AI for Android app development without the complexity of manual toolchain setup.
