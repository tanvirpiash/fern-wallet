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
# No "<app> isn't responding" / crash dialogs: in runs 29 and 32 the emulator's Pixel Launcher kept hanging and its
# dialog covered the app for the whole walk. The app's own hangs still show in the logcat and fail the steps.
adb shell settings put global hide_error_dialogs 1
bun scripts/e2e/drive.mjs "$out"
# The walk itself never fails the job: results are reviewed from the report (summary step).
exit 0
