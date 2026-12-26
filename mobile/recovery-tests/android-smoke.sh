#!/usr/bin/env bash
set -euo pipefail
apk="${1:?Supply APK path}"
expected_version="${2:?Supply expected version code}"
test -s "$apk"
mkdir -p smoke-results
sha256sum "$apk" | tee smoke-results/apk-sha256.txt
"$ANDROID_HOME/emulator/emulator" -list-avds | grep -Fx psiu_smoke
adb start-server
"$ANDROID_HOME/emulator/emulator" -avd psiu_smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 2048 -cores 2 > smoke-results/emulator.log 2>&1 &
EMULATOR_PID=$!
collect() {
  result=$?
  if [ "$result" -ne 0 ]; then tail -n 80 smoke-results/emulator.log || true; fi
  timeout 20 adb logcat -d -s AndroidRuntime ReactNative ReactNativeJS PsiuStartup > smoke-results/app.log 2>&1 || true
  timeout 15 adb exec-out screencap -p > smoke-results/screen.png 2>/dev/null || true
  timeout 10 adb emu kill >/dev/null 2>&1 || true
  kill "$EMULATOR_PID" 2>/dev/null || true
}
trap collect EXIT
# Fail immediately when the emulator process exits rather than silently waiting
# for an adb device that will never appear.
for _ in $(seq 1 120); do
  if ! kill -0 "$EMULATOR_PID" 2>/dev/null; then
    cat smoke-results/emulator.log
    exit 1
  fi
  if [ "$(timeout 5 adb get-state 2>/dev/null || true)" = device ]; then break; fi
  sleep 3
done
test "$(adb get-state)" = device
for _ in $(seq 1 120); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; then break; fi
  if ! kill -0 "$EMULATOR_PID" 2>/dev/null; then cat smoke-results/emulator.log; exit 1; fi
  sleep 4
done
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
adb shell input keyevent 82
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable || true
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
adb reverse --remove-all
adb install "$apk"
adb shell dumpsys package com.eliseo.app > smoke-results/package.txt
grep -Eq "versionCode=${expected_version}([[:space:]]|$)" smoke-results/package.txt
installed_path="$(adb shell pm path com.eliseo.app | head -n 1 | cut -d: -f2- | tr -d '\r')"
test -n "$installed_path"
installed_hash="$(adb shell sha256sum "$installed_path" | tr -d '\r' | awk '{print $1}')"
expected_hash="$(sha256sum "$apk" | awk '{print $1}')"
test "$installed_hash" = "$expected_hash"
adb logcat -c
adb shell am start -W -n com.eliseo.app/.MainActivity | tee smoke-results/launch.txt
grep -q 'Status: ok' smoke-results/launch.txt
ready=false
for _ in $(seq 1 24); do
  if timeout 15 adb shell uiautomator dump /sdcard/psiu-smoke.xml >/dev/null 2>&1 &&
     adb pull /sdcard/psiu-smoke.xml smoke-results/ui.xml >/dev/null 2>&1; then
    if python3 - <<'PY'
import xml.etree.ElementTree as ET
root = ET.parse("smoke-results/ui.xml").getroot()
nodes = [n for n in root.iter("node") if n.get("package") == "com.eliseo.app"]
text = " ".join((n.get("text", "") + " " + n.get("content-desc", "")) for n in nodes).lower()
if "não foi possível abrir esta tela" in text or "unable to load script" in text:
    raise SystemExit(1)
if not (("e-mail" in text and "senha" in text) or ("email" in text and "password" in text)) or "plums" not in text:
    raise SystemExit(1)
print("Login screen rendered with email and password fields.")
PY
    then
      ready=true
      break
    fi
  fi
  sleep 3
done
test "$ready" = true
adb shell pidof com.eliseo.app
adb logcat -b crash -d > smoke-results/crash.log
if grep -q 'Process: com.eliseo.app,' smoke-results/crash.log; then
  echo "App crashed during offline startup"
  exit 1
fi
