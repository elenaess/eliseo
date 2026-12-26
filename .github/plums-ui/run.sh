#!/usr/bin/env bash
set -euo pipefail
test -d "$RUNNER_TEMP/plums-ui/android"
apk="$RUNNER_TEMP/plums-ui/android/app/build/outputs/apk/release/app-release.apk"
test -s "$apk"
# Only the disposable offline app is installed in this job.
sed '/^ready=false/,$d' mobile/recovery-tests/android-smoke.sh > "$RUNNER_TEMP/boot.sh"
echo 'python3 .github/plums-ui/tour.py' >> "$RUNNER_TEMP/boot.sh"
sed -i '/^adb shell input keyevent 82/i adb shell settings put global heads_up_notifications_enabled 0\nadb shell settings put global window_animation_scale 0\nadb shell wm size 600x1260\nadb shell wm density 240' "$RUNNER_TEMP/boot.sh"
for pass in first retry; do
  if bash "$RUNNER_TEMP/boot.sh" "$apk" 38; then exit 0; fi
  cp smoke-results/app.log "smoke-results/$pass.log" || true
  adb kill-server || true
  sleep 5
done
exit 1
