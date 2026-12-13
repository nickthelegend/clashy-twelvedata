// MIT · Copyright (c) 2026 Nivesh Gajengi
// Signs Android release builds with Clashy's release keystore, kept outside git. Point CLASHY_SIGNING_PROPERTIES at a
// properties file with storeFile, storePassword, keyAlias and keyPassword (default:
// /Volumes/Extreme SSD/Projects/clockin/.keys/clashy-signing.properties). The file is read by Gradle at build time;
// nothing from it is written into the project. A release build refuses to package with missing or incomplete
// credentials instead of falling back to the debug key (the Nov 27 APK was debug-signed).
// Release builds also run R8 and shrink resources (smaller APK), and the JS bundler runs with one worker (low-RAM Mac).
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

const MARK = '// clashy: release signing';
const SNIPPET = `
${MARK}
def clashySigningFile = file(System.getenv("CLASHY_SIGNING_PROPERTIES") ?: "/Volumes/Extreme SSD/Projects/clockin/.keys/clashy-signing.properties")
def clashySigning = new Properties()
if (clashySigningFile.exists()) { clashySigningFile.withInputStream { clashySigning.load(it) } }
android {
    signingConfigs {
        clashyRelease {
            if (clashySigningFile.exists()) {
                storeFile file(clashySigning['storeFile'])
                storePassword clashySigning['storePassword']
                keyAlias clashySigning['keyAlias']
                keyPassword clashySigning['keyPassword']
            }
        }
    }
    buildTypes {
        release {
            if (clashySigningFile.exists()) { signingConfig signingConfigs.clashyRelease }
        }
    }
}
// clashy: release requires the release identity
gradle.taskGraph.whenReady { graph ->
    if (graph.allTasks.any { it.name in ['assembleRelease', 'bundleRelease', 'packageRelease'] } && !(clashySigningFile.exists() && ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].every { clashySigning[it] } && new File(clashySigning['storeFile']).exists())) {
        throw new GradleException('Release signing credentials are missing or incomplete (CLASHY_SIGNING_PROPERTIES); refusing a debug-signed release')
    }
}
`;

module.exports = function withReleaseSigning(config) {
  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARK)) cfg.modResults.contents += SNIPPET;
    return cfg;
  });
  return withGradleProperties(config, (cfg) => {
    const set = (key, value) => {
      const hit = cfg.modResults.find((p) => p.type === 'property' && p.key === key);
      if (hit) hit.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    };
    set('android.enableMinifyInReleaseBuilds', 'true');
    set('android.enableShrinkResourcesInReleaseBuilds', 'true');
    return cfg;
  });
};
