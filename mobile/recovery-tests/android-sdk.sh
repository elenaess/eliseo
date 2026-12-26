#!/usr/bin/env bash
set -euo pipefail

# Use the provisioned SDK where available. Recent runner images may not put
# cmdline-tools on PATH or may omit them completely.
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
manager=""
if [ -d "$sdk/cmdline-tools" ]; then
  manager="$(find "$sdk/cmdline-tools" -type f -name sdkmanager | sort -V | tail -1)"
fi
if [ ! -x "$manager" ]; then
  sdk="$RUNNER_TEMP/psiu-android-sdk"
  mkdir -p "$sdk/cmdline-tools"
  curl --fail --location --retry 3 -o "$RUNNER_TEMP/psiu-commandlinetools.zip" https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
  unzip -q "$RUNNER_TEMP/psiu-commandlinetools.zip" -d "$RUNNER_TEMP/psiu-commandlinetools"
  mv "$RUNNER_TEMP/psiu-commandlinetools/cmdline-tools" "$sdk/cmdline-tools/latest"
  manager="$sdk/cmdline-tools/latest/bin/sdkmanager"
fi
avd="$(dirname "$manager")/avdmanager"
test -x "$manager"
test -x "$avd"
export ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk"
echo "ANDROID_HOME=$sdk" >> "$GITHUB_ENV"
echo "ANDROID_SDK_ROOT=$sdk" >> "$GITHUB_ENV"
printf '%s\n' "$(dirname "$manager")" "$sdk/platform-tools" "$sdk/emulator" >> "$GITHUB_PATH"
# yes exits on SIGPIPE when sdkmanager has enough answers. Preserve the
# sdkmanager exit code rather than taking the pipe's yes exit code.
set +o pipefail
yes | "$manager" --sdk_root="$sdk" --licenses >/dev/null
set -o pipefail
"$manager" --sdk_root="$sdk" --install "platform-tools" "emulator" "system-images;android-35;google_apis;x86_64"
# Keep legacy and modern Android tools on one explicit, shared AVD directory.
export ANDROID_SDK_HOME="$RUNNER_TEMP/psiu-sdk-user"
export ANDROID_USER_HOME="$ANDROID_SDK_HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
printf '%s\n' "ANDROID_SDK_HOME=$ANDROID_SDK_HOME" "ANDROID_USER_HOME=$ANDROID_USER_HOME" "ANDROID_AVD_HOME=$ANDROID_AVD_HOME" >> "$GITHUB_ENV"
echo no | "$avd" create avd --force --name psiu_smoke --package "system-images;android-35;google_apis;x86_64" --path "$ANDROID_AVD_HOME/psiu_smoke.avd"
"$avd" list avd
test -f "$ANDROID_AVD_HOME/psiu_smoke.ini"
"$sdk/emulator/emulator" -list-avds | grep -Fx psiu_smoke
test -c /dev/kvm
sudo chown "$(id -u):$(id -g)" /dev/kvm
sudo chmod u+rw /dev/kvm
"$sdk/emulator/emulator" -accel-check
