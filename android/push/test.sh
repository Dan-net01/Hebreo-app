set -eu
bash android/test.sh
adb logcat -c
adb shell input keyevent KEYCODE_SLEEP
adb shell am broadcast -n app.alef.study/.DebugSync
for i in $(seq 1 40); do
  adb logcat -d -s AlefTest >push-trace.txt
  if grep -q 'Verified catalog job 43' push-trace.txt; then
    adb shell input keyevent KEYCODE_WAKEUP
    exit 0
  fi
  sleep 2
done
cat push-trace.txt
exit 1
