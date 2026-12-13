// MIT · Copyright (c) 2026 Nivesh Gajengi
// Stamps the git commit a build was made from into the Android manifest as <meta-data android:name="fun.clashy.commit">
// (and the network as fun.clashy.net), so a released APK can be traced to one commit without trusting release notes:
//   aapt2 dump xmltree --file AndroidManifest.xml clashy.apk | grep -A1 fun.clashy
// scripts/build-android.sh sets CLASHY_BUILD_COMMIT (and refuses a dirty tree); without it nothing is stamped.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withBuildStamp(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const stamp = { 'fun.clashy.commit': process.env.CLASHY_BUILD_COMMIT, 'fun.clashy.net': process.env.EXPO_PUBLIC_CLASHY_NET };
    for (const [name, value] of Object.entries(stamp)) {
      if (value) AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, value);
      else AndroidConfig.Manifest.removeMetaDataItemFromMainApplication(app, name);
    }
    return cfg;
  });
};
