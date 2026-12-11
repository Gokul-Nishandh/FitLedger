const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) => withAppBuildGradle(config, (config) => {
  const marker = '// Bundle FitLedger form camera.';
  if (config.modResults.contents.includes(marker)) return config;
  config.modResults.contents += `
${marker}
abstract class FitLedgerCameraBundle extends Exec {
    @OutputDirectory
    abstract DirectoryProperty getCameraAssets()
}
def bundleFormCamera = tasks.register("bundleFitLedgerFormCamera", FitLedgerCameraBundle) {
    workingDir rootProject.projectDir.parentFile
    inputs.files(fileTree(workingDir) {
        include "app/**", "src/**", "assets/**", "scripts/package-android-camera.mjs",
                "app.json", "package.json", "package-lock.json", "metro.config.js"
    })
    cameraAssets.set(layout.buildDirectory.dir("generated/formCameraAssets"))
    doFirst {
        commandLine "node", "scripts/package-android-camera.mjs", cameraAssets.get().asFile.absolutePath
    }
}
androidComponents {
    onVariants(selector().withBuildType("release")) { variant ->
        variant.sources.assets.addGeneratedSourceDirectory(bundleFormCamera) { task -> task.cameraAssets }
    }
}
`;
  return config;
});
