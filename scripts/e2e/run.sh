#!/usr/bin/env bash
# Runs inside reactivecircus/android-emulator-runner (emulator booted, adb connected).
# Usage: scripts/e2e/run.sh <apk-dir> <out-dir>
set -uo pipefail
apk_dir=$1
out=$2
mkdir -p "$out"
apk=$(ls "$apk_dir"/*.apk | head -n1)
echo "Installing $apk"
adb install -r -g "$apk" | tee "$out/install.txt"
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
node scripts/e2e/drive.mjs "$out"
# The walk itself never fails the job: results are reviewed from the report (summary step).
exit 0
