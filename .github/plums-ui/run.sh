#!/usr/bin/env bash
set -euo pipefail
test -d "$RUNNER_TEMP/plums-ui/android"
apk="$RUNNER_TEMP/plums-ui/android/app/build/outputs/apk/release/app-release.apk"
test -s "$apk"
# Reuse the boot sequence and offline launch, never the APK delivery job.
sed '/^ready=false/,$d' mobile/recovery-tests/android-smoke.sh | head -n 54 > "$RUNNER_TEMP/boot.sh"
echo 'python3 .github/plums-ui/tour.py' >> "$RUNNER_TEMP/boot.sh"
sed -i '/^adb install/i adb shell wm size 1080x2280\nadb shell wm density 420' "$RUNNER_TEMP/boot.sh"
bash "$RUNNER_TEMP/boot.sh" "$apk" 38
