/**
 * Project Scaffolder Service
 * Handles creating Android project boilerplate and templates
 */

import fs from 'fs-extra';
import path from 'path';
import { 
  ANDROID_SDK, 
  PROJECT_TEMPLATES, 
  GRADLE_CONFIG, 
  COMMON_DEPENDENCIES, 
  ANDROID_PERMISSIONS 
} from '../constants.js';
import type { 
  ProjectScaffoldOptions, 
  AndroidProject, 
  TemplateVariables,
  AndroidProjectTemplate,
  AndroidTemplateFile 
} from '../types.js';

export class ProjectScaffolder {
  
  /**
   * Create a new Android project
   */
  async createProject(options: ProjectScaffoldOptions): Promise<AndroidProject> {
    const {
      name,
      packageName,
      language,
      template,
      minSdk,
      targetSdk,
      useAndroidX,
      includeTests,
      outputPath
    } = options;

    // Validate package name
    this.validatePackageName(packageName);

    // Create project directory
    const projectPath = path.join(outputPath, name);
    await fs.ensureDir(projectPath);

    // Generate template variables
    const templateVars: TemplateVariables = {
      PROJECT_NAME: name,
      PACKAGE_NAME: packageName,
      ACTIVITY_NAME: this.generateActivityName(name),
      LAYOUT_NAME: this.generateLayoutName(name),
      MIN_SDK: minSdk.toString(),
      TARGET_SDK: targetSdk.toString(),
      COMPILE_SDK: ANDROID_SDK.COMPILE_SDK.toString(),
      VERSION_CODE: '1',
      VERSION_NAME: '1.0',
      USE_ANDROIDX: useAndroidX,
      LANGUAGE: language,
      CURRENT_DATE: new Date().toISOString().split('T')[0],
      AUTHOR: 'Android MCP Server'
    };

    // Get project template
    const projectTemplate = this.getProjectTemplate(template);

    // Create project structure
    await this.createProjectStructure(projectPath, language, useAndroidX);

    // Generate files from template
    await this.generateTemplateFiles(projectPath, projectTemplate, templateVars);

    // Create build files
    await this.createBuildFiles(projectPath, templateVars);

    // Create manifest
    await this.createManifest(projectPath, templateVars);

    // Create source files
    await this.createSourceFiles(projectPath, templateVars, projectTemplate);

    // Create resources
    await this.createResources(projectPath, templateVars);

    // Create tests if requested
    if (includeTests) {
      await this.createTestFiles(projectPath, templateVars);
    }

    // Create project info object
    const project: AndroidProject = {
      name,
      packageName,
      path: projectPath,
      buildType: 'debug',
      minSdk: minSdk,
      targetSdk: targetSdk,
      compileSdk: ANDROID_SDK.COMPILE_SDK,
      applicationId: packageName,
      versionCode: 1,
      versionName: '1.0',
      language,
      template: projectTemplate
    };

    return project;
  }

  /**
   * Create basic project structure
   */
  private async createProjectStructure(
    projectPath: string, 
    language: 'java' | 'kotlin',
    useAndroidX: boolean
  ): Promise<void> {
    const dirs = [
      'app/src/main',
      `app/src/main/${language}`,
      'app/src/main/res/layout',
      'app/src/main/res/values',
      'app/src/main/res/values-night',
      'app/src/main/res/drawable',
      'app/src/main/res/drawable-v24',
      'app/src/main/res/mipmap-hdpi',
      'app/src/main/res/mipmap-mdpi',
      'app/src/main/res/mipmap-xhdpi',
      'app/src/main/res/mipmap-xxhdpi',
      'app/src/main/res/mipmap-xxxhdpi',
      'app/src/test/java',
      'app/src/androidTest/java',
      'gradle/wrapper'
    ];

    for (const dir of dirs) {
      await fs.ensureDir(path.join(projectPath, dir));
    }
  }

  /**
   * Generate template files
   */
  private async generateTemplateFiles(
    projectPath: string,
    template: AndroidProjectTemplate,
    vars: TemplateVariables
  ): Promise<void> {
    for (const file of template.files) {
      const outputPath = path.join(projectPath, this.replacePlaceholders(file.path, vars));
      await fs.ensureDir(path.dirname(outputPath));

      let content = file.content;
      if (file.isTemplate) {
        content = this.replacePlaceholders(content, vars);
      }

      await fs.writeFile(outputPath, content, 'utf8');
    }
  }

  /**
   * Create build files (build.gradle, settings.gradle, etc.)
   */
  private async createBuildFiles(projectPath: string, vars: TemplateVariables): Promise<void> {
    // Root build.gradle
    const rootBuildGradle = `// Top-level build file where you can add configuration options common to all sub-projects/modules.
plugins {
    id 'com.android.application' version '${ANDROID_SDK.AGP_VERSION}' apply false
    id 'com.android.library' version '${ANDROID_SDK.AGP_VERSION}' apply false
    ${vars.LANGUAGE === 'kotlin' ? `id 'org.jetbrains.kotlin.android' version '${ANDROID_SDK.KOTLIN_VERSION}' apply false` : ''}
}

task clean(type: Delete) {
    delete rootProject.buildDir
}`;

    await fs.writeFile(path.join(projectPath, 'build.gradle'), rootBuildGradle);

    // settings.gradle
    const settingsGradle = `pluginManagement {
    repositories {
        gradlePluginPortal()
        google()
        mavenCentral()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${vars.PROJECT_NAME}"
include ':app'`;

    await fs.writeFile(path.join(projectPath, 'settings.gradle'), settingsGradle);

    // App build.gradle
    const appBuildGradle = `plugins {
    id 'com.android.application'
    ${vars.LANGUAGE === 'kotlin' ? `id 'org.jetbrains.kotlin.android'` : ''}
}

android {
    namespace '${vars.PACKAGE_NAME}'
    compileSdk ${vars.COMPILE_SDK}

    defaultConfig {
        applicationId "${vars.PACKAGE_NAME}"
        minSdk ${vars.MIN_SDK}
        targetSdk ${vars.TARGET_SDK}
        versionCode ${vars.VERSION_CODE}
        versionName "${vars.VERSION_NAME}"

        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_1_8
        targetCompatibility JavaVersion.VERSION_1_8
    }
    ${vars.LANGUAGE === 'kotlin' ? `kotlinOptions {
        jvmTarget = '1.8'
    }` : ''}
    buildFeatures {
        viewBinding true
    }
}

dependencies {
    ${this.generateDependencies(vars)}
}`;

    await fs.writeFile(path.join(projectPath, 'app/build.gradle'), appBuildGradle);

    // Gradle wrapper
    await this.createGradleWrapper(projectPath);

    // proguard-rules.pro
    const proguardRules = `# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile`;

    await fs.writeFile(path.join(projectPath, 'app/proguard-rules.pro'), proguardRules);
  }

  /**
   * Create Android manifest
   */
  private async createManifest(projectPath: string, vars: TemplateVariables): Promise<void> {
    const manifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <application
        android:allowBackup="true"
        android:dataExtractionRules="@xml/data_extraction_rules"
        android:fullBackupContent="@xml/backup_rules"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:theme="@style/Theme.${vars.PROJECT_NAME.replace(/[^a-zA-Z0-9]/g, '')}"
        tools:targetApi="31">
        <activity
            android:name=".${vars.ACTIVITY_NAME}"
            android:exported="true"
            android:theme="@style/Theme.${vars.PROJECT_NAME.replace(/[^a-zA-Z0-9]/g, '')}.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>`;

    await fs.writeFile(path.join(projectPath, 'app/src/main/AndroidManifest.xml'), manifest);
  }

  /**
   * Create source files
   */
  private async createSourceFiles(
    projectPath: string, 
    vars: TemplateVariables,
    template: AndroidProjectTemplate
  ): Promise<void> {
    const sourceDir = path.join(projectPath, `app/src/main/${vars.LANGUAGE}`, ...vars.PACKAGE_NAME.split('.'));
    await fs.ensureDir(sourceDir);

    if (vars.LANGUAGE === 'kotlin') {
      await this.createKotlinSources(sourceDir, vars, template);
    } else {
      await this.createJavaSources(sourceDir, vars, template);
    }
  }

  /**
   * Create Kotlin source files
   */
  private async createKotlinSources(
    sourceDir: string, 
    vars: TemplateVariables,
    template: AndroidProjectTemplate
  ): Promise<void> {
    const mainActivity = `package ${vars.PACKAGE_NAME}

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.navigation.findNavController
import androidx.navigation.ui.AppBarConfiguration
import androidx.navigation.ui.navigateUp
import androidx.navigation.ui.setupActionBarWithNavController
import android.view.Menu
import android.view.MenuItem
import ${vars.PACKAGE_NAME}.databinding.Activity${vars.ACTIVITY_NAME}Binding

class ${vars.ACTIVITY_NAME} : AppCompatActivity() {

    private lateinit var appBarConfiguration: AppBarConfiguration
    private lateinit var binding: Activity${vars.ACTIVITY_NAME}Binding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        binding = Activity${vars.ACTIVITY_NAME}Binding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.toolbar)

        val navController = findNavController(R.id.nav_host_fragment_content_${vars.LAYOUT_NAME})
        appBarConfiguration = AppBarConfiguration(navController.graph)
        setupActionBarWithNavController(navController, appBarConfiguration)

        binding.fab.setOnClickListener { view ->
            Snackbar.make(view, "Replace with your own action", Snackbar.LENGTH_LONG)
                .setAction("Action", null).show()
        }
    }

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.menu_${vars.LAYOUT_NAME}, menu)
        return true
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
            R.id.action_settings -> true
            else -> super.onOptionsItemSelected(item)
        }
    }

    override fun onSupportNavigateUp(): Boolean {
        val navController = findNavController(R.id.nav_host_fragment_content_${vars.LAYOUT_NAME})
        return navController.navigateUp(appBarConfiguration)
                || super.onSupportNavigateUp()
    }
}`;

    await fs.writeFile(path.join(sourceDir, `${vars.ACTIVITY_NAME}.kt`), mainActivity);
  }

  /**
   * Create Java source files
   */
  private async createJavaSources(
    sourceDir: string, 
    vars: TemplateVariables,
    template: AndroidProjectTemplate
  ): Promise<void> {
    const mainActivity = `package ${vars.PACKAGE_NAME};

import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;
import androidx.navigation.NavController;
import androidx.navigation.Navigation;
import androidx.navigation.ui.AppBarConfiguration;
import androidx.navigation.ui.NavigationUI;
import android.view.Menu;
import android.view.MenuItem;
import ${vars.PACKAGE_NAME}.databinding.Activity${vars.ACTIVITY_NAME}Binding;

public class ${vars.ACTIVITY_NAME} extends AppCompatActivity {

    private AppBarConfiguration appBarConfiguration;
    private Activity${vars.ACTIVITY_NAME}Binding binding;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        binding = Activity${vars.ACTIVITY_NAME}Binding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        setSupportActionBar(binding.toolbar);

        NavController navController = Navigation.findNavController(this, R.id.nav_host_fragment_content_${vars.LAYOUT_NAME});
        appBarConfiguration = new AppBarConfiguration.Builder(navController.getGraph()).build();
        NavigationUI.setupActionBarWithNavController(this, navController, appBarConfiguration);

        binding.fab.setOnClickListener(view -> 
            Snackbar.make(view, "Replace with your own action", Snackbar.LENGTH_LONG)
                .setAction("Action", null).show()
        );
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        getMenuInflater().inflate(R.menu.menu_${vars.LAYOUT_NAME}, menu);
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        int id = item.getItemId();
        if (id == R.id.action_settings) {
            return true;
        }
        return super.onOptionsItemSelected(item);
    }

    @Override
    public boolean onSupportNavigateUp() {
        NavController navController = Navigation.findNavController(this, R.id.nav_host_fragment_content_${vars.LAYOUT_NAME});
        return NavigationUI.navigateUp(navController, appBarConfiguration)
                || super.onSupportNavigateUp();
    }
}`;

    await fs.writeFile(path.join(sourceDir, `${vars.ACTIVITY_NAME}.java`), mainActivity);
  }

  /**
   * Create resource files
   */
  private async createResources(projectPath: string, vars: TemplateVariables): Promise<void> {
    const resDir = path.join(projectPath, 'app/src/main/res');

    // strings.xml
    const strings = `<resources>
    <string name="app_name">${vars.PROJECT_NAME}</string>
    <string name="action_settings">Settings</string>
    <!-- Strings used for fragments for navigation -->
    <string name="first_fragment_label">First Fragment</string>
    <string name="second_fragment_label">Second Fragment</string>
    <string name="next">Next</string>
    <string name="previous">Previous</string>
    <string name="hello_first_fragment">Hello first fragment</string>
    <string name="hello_second_fragment">Hello second fragment. Arg: %1$s</string>
</resources>`;

    await fs.writeFile(path.join(resDir, 'values/strings.xml'), strings);

    // colors.xml
    const colors = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="purple_200">#FFBB86FC</color>
    <color name="purple_500">#FF6200EE</color>
    <color name="purple_700">#FF3700B3</color>
    <color name="teal_200">#FF03DAC5</color>
    <color name="teal_700">#FF018786</color>
    <color name="black">#FF000000</color>
    <color name="white">#FFFFFFFF</color>
</resources>`;

    await fs.writeFile(path.join(resDir, 'values/colors.xml'), colors);

    // themes.xml
    await this.createThemes(resDir, vars);

    // layout files
    await this.createLayouts(resDir, vars);
  }

  /**
   * Create theme files
   */
  private async createThemes(resDir: string, vars: TemplateVariables): Promise<void> {
    const themeName = `Theme.${vars.PROJECT_NAME.replace(/[^a-zA-Z0-9]/g, '')}`;
    
    const themes = `<resources xmlns:tools="http://schemas.android.com/tools">
    <!-- Base application theme. -->
    <style name="${themeName}" parent="Theme.Material3.DayNight">
        <!-- Primary brand color. -->
        <item name="colorPrimary">@color/purple_500</item>
        <item name="colorPrimaryVariant">@color/purple_700</item>
        <item name="colorOnPrimary">@color/white</item>
        <!-- Secondary brand color. -->
        <item name="colorSecondary">@color/teal_200</item>
        <item name="colorSecondaryVariant">@color/teal_700</item>
        <item name="colorOnSecondary">@color/black</item>
        <!-- Status bar color. -->
        <item name="android:statusBarColor">?attr/colorPrimaryVariant</item>
        <!-- Customize your theme here. -->
    </style>

    <style name="${themeName}.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
    </style>

    <style name="${themeName}.AppBarOverlay" parent="ThemeOverlay.AppCompat.Dark.ActionBar" />

    <style name="${themeName}.PopupOverlay" parent="ThemeOverlay.AppCompat.Light" />
</resources>`;

    await fs.writeFile(path.join(resDir, 'values/themes.xml'), themes);

    // Night theme
    const nightThemes = `<resources xmlns:tools="http://schemas.android.com/tools">
    <!-- Base application theme. -->
    <style name="${themeName}" parent="Theme.Material3.DayNight">
        <!-- Primary brand color. -->
        <item name="colorPrimary">@color/purple_200</item>
        <item name="colorPrimaryVariant">@color/purple_700</item>
        <item name="colorOnPrimary">@color/black</item>
        <!-- Secondary brand color. -->
        <item name="colorSecondary">@color/teal_200</item>
        <item name="colorSecondaryVariant">@color/teal_200</item>
        <item name="colorOnSecondary">@color/black</item>
        <!-- Status bar color. -->
        <item name="android:statusBarColor">?attr/colorPrimaryVariant</item>
        <!-- Customize your theme here. -->
    </style>
</resources>`;

    await fs.writeFile(path.join(resDir, 'values-night/themes.xml'), nightThemes);
  }

  /**
   * Create layout files
   */
  private async createLayouts(resDir: string, vars: TemplateVariables): Promise<void> {
    const layoutDir = path.join(resDir, 'layout');

    // Activity layout
    const activityLayout = `<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout 
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    xmlns:tools="http://schemas.android.com/tools"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    tools:context=".${vars.ACTIVITY_NAME}">

    <com.google.android.material.appbar.AppBarLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:theme="@style/Theme.${vars.PROJECT_NAME.replace(/[^a-zA-Z0-9]/g, '')}.AppBarOverlay">

        <androidx.appcompat.widget.Toolbar
            android:id="@+id/toolbar"
            android:layout_width="match_parent"
            android:layout_height="?attr/actionBarSize"
            android:background="?attr/colorPrimary"
            app:popupTheme="@style/Theme.${vars.PROJECT_NAME.replace(/[^a-zA-Z0-9]/g, '')}.PopupOverlay" />

    </com.google.android.material.appbar.AppBarLayout>

    <include layout="@layout/content_${vars.LAYOUT_NAME}" />

    <com.google.android.material.floatingactionbutton.FloatingActionButton
        android:id="@+id/fab"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="bottom|end"
        android:layout_marginEnd="@dimen/fab_margin"
        android:layout_marginBottom="16dp"
        app:srcCompat="@android:drawable/ic_dialog_email" />

</androidx.coordinatorlayout.widget.CoordinatorLayout>`;

    await fs.writeFile(path.join(layoutDir, `activity_${vars.LAYOUT_NAME}.xml`), activityLayout);

    // Content layout
    const contentLayout = `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout 
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    app:layout_behavior="@string/appbar_scrolling_view_behavior">

    <androidx.fragment.app.FragmentContainerView
        android:id="@+id/nav_host_fragment_content_${vars.LAYOUT_NAME}"
        android:name="androidx.navigation.fragment.NavHostFragment"
        android:layout_width="0dp"
        android:layout_height="0dp"
        app:layout_constraintLeft_toLeftOf="parent"
        app:layout_constraintRight_toRightOf="parent"
        app:layout_constraintTop_toTopOf="parent"
        app:layout_constraintBottom_toBottomOf="parent"
        app:navGraph="@navigation/nav_graph" />
</androidx.constraintlayout.widget.ConstraintLayout>`;

    await fs.writeFile(path.join(layoutDir, `content_${vars.LAYOUT_NAME}.xml`), contentLayout);
  }

  /**
   * Create Gradle wrapper
   */
  private async createGradleWrapper(projectPath: string): Promise<void> {
    const wrapperDir = path.join(projectPath, 'gradle/wrapper');
    
    // gradle-wrapper.properties
    const wrapperProperties = `#${new Date().toDateString()}
distributionBase=GRADLE_USER_HOME
distributionUrl=${GRADLE_CONFIG.DISTRIBUTION_URL}
distributionPath=wrapper/dists
zipStorePath=wrapper/dists
zipStoreBase=GRADLE_USER_HOME`;

    await fs.writeFile(path.join(wrapperDir, 'gradle-wrapper.properties'), wrapperProperties);

    // gradlew script (will be generated by Gradle init)
    const gradlew = `#!/usr/bin/env sh
# Gradle wrapper script for Unix-like systems`;
    
    await fs.writeFile(path.join(projectPath, 'gradlew'), gradlew);
    await fs.chmod(path.join(projectPath, 'gradlew'), '755');
  }

  /**
   * Create test files
   */
  private async createTestFiles(projectPath: string, vars: TemplateVariables): Promise<void> {
    // Unit test
    const unitTest = vars.LANGUAGE === 'kotlin' 
      ? this.createKotlinUnitTest(vars)
      : this.createJavaUnitTest(vars);

    const testDir = path.join(projectPath, 'app/src/test', vars.LANGUAGE, ...vars.PACKAGE_NAME.split('.'));
    await fs.ensureDir(testDir);
    const testExt = vars.LANGUAGE === 'kotlin' ? 'kt' : 'java';
    await fs.writeFile(path.join(testDir, `ExampleUnitTest.${testExt}`), unitTest);

    // Instrumented test
    const instrumentedTest = vars.LANGUAGE === 'kotlin'
      ? this.createKotlinInstrumentedTest(vars)
      : this.createJavaInstrumentedTest(vars);

    const androidTestDir = path.join(projectPath, 'app/src/androidTest/java', ...vars.PACKAGE_NAME.split('.'));
    await fs.ensureDir(androidTestDir);
    await fs.writeFile(path.join(androidTestDir, `ExampleInstrumentedTest.${testExt}`), instrumentedTest);
  }

  /**
   * Generate dependencies for build.gradle
   */
  private generateDependencies(vars: TemplateVariables): string {
    const deps = [
      `implementation '${COMMON_DEPENDENCIES.ANDROIDX_CORE}'`,
      `implementation '${COMMON_DEPENDENCIES.ANDROIDX_APPCOMPAT}'`,
      `implementation '${COMMON_DEPENDENCIES.MATERIAL}'`,
      `implementation '${COMMON_DEPENDENCIES.CONSTRAINT_LAYOUT}'`,
      `implementation '${COMMON_DEPENDENCIES.NAVIGATION_FRAGMENT}'`,
      `implementation '${COMMON_DEPENDENCIES.NAVIGATION_UI}'`,
      `testImplementation '${COMMON_DEPENDENCIES.JUNIT}'`,
      `androidTestImplementation '${COMMON_DEPENDENCIES.ANDROIDX_JUNIT}'`,
      `androidTestImplementation '${COMMON_DEPENDENCIES.ESPRESSO_CORE}'`
    ];

    return deps.map(dep => `    ${dep}`).join('\n');
  }

  /**
   * Helper methods
   */
  private validatePackageName(packageName: string): void {
    const packageRegex = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)*$/;
    if (!packageRegex.test(packageName)) {
      throw new Error(`Invalid package name: ${packageName}`);
    }
  }

  private generateActivityName(projectName: string): string {
    return projectName.replace(/[^a-zA-Z0-9]/g, '') + 'Activity';
  }

  private generateLayoutName(projectName: string): string {
    return projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  private replacePlaceholders(content: string, vars: TemplateVariables): string {
    let result = content;
    
    Object.entries(vars).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      result = result.replace(new RegExp(placeholder, 'g'), String(value));
    });

    return result;
  }

  private getProjectTemplate(templateType: string): AndroidProjectTemplate {
    const template = Object.values(PROJECT_TEMPLATES).find(t => t.type === templateType);
    if (!template) {
      throw new Error(`Unknown template type: ${templateType}`);
    }

    return {
      ...template,
      files: [] // Files are generated dynamically
    };
  }

  private createKotlinUnitTest(vars: TemplateVariables): string {
    return `package ${vars.PACKAGE_NAME}

import org.junit.Test
import org.junit.Assert.*

/**
 * Example local unit test, which will execute on the development machine (host).
 *
 * See [testing documentation](http://d.android.com/tools/testing).
 */
class ExampleUnitTest {
    @Test
    fun addition_isCorrect() {
        assertEquals(4, 2 + 2)
    }
}`;
  }

  private createJavaUnitTest(vars: TemplateVariables): string {
    return `package ${vars.PACKAGE_NAME};

import org.junit.Test;
import static org.junit.Assert.*;

/**
 * Example local unit test, which will execute on the development machine (host).
 *
 * @see <a href="http://d.android.com/tools/testing">Testing documentation</a>
 */
public class ExampleUnitTest {
    @Test
    public void addition_isCorrect() {
        assertEquals(4, 2 + 2);
    }
}`;
  }

  private createKotlinInstrumentedTest(vars: TemplateVariables): string {
    return `package ${vars.PACKAGE_NAME}

import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.Assert.*

/**
 * Instrumented test, which will execute on an Android device.
 *
 * See [testing documentation](http://d.android.com/tools/testing).
 */
@RunWith(AndroidJUnit4::class)
class ExampleInstrumentedTest {
    @Test
    fun useAppContext() {
        // Context of the app under test.
        val appContext = InstrumentationRegistry.getInstrumentation().targetContext
        assertEquals("${vars.PACKAGE_NAME}", appContext.packageName)
    }
}`;
  }

  private createJavaInstrumentedTest(vars: TemplateVariables): string {
    return `package ${vars.PACKAGE_NAME};

import android.content.Context;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Instrumented test, which will execute on an Android device.
 *
 * @see <a href="http://d.android.com/tools/testing">Testing documentation</a>
 */
@RunWith(AndroidJUnit4.class)
public class ExampleInstrumentedTest {
    @Test
    public void useAppContext() {
        // Context of the app under test.
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("${vars.PACKAGE_NAME}", appContext.getPackageName());
    }
}`;
  }
}
