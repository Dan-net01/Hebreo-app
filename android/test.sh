set -eu
adb install Hebreo-Alef.apk
adb shell am start -W app.alef.study/.Main
sleep 14
snapshot(){
 # Accept only a fresh, complete UI hierarchy. Retry transient adb/UI failures.
 for attempt in 1 2 3 4; do
  rm -f screen.xml
  if adb shell rm -f /sdcard/screen.xml &&
     adb shell uiautomator dump /sdcard/screen.xml &&
     adb pull /sdcard/screen.xml screen.xml &&
     grep -q '</hierarchy>' screen.xml &&
     grep -q 'package="app.alef.study"' screen.xml; then
   grep -oE 'text="[^"]+"' screen.xml | head -14
   return 0
  fi
  echo "UI snapshot failed on attempt $attempt" >&2
  sleep 2
 done
 return 1
}
snapshot
adb logcat -d -s AlefTest | head -30
adb shell input keyevent HOME
sleep 4
adb shell am kill app.alef.study
adb shell cmd jobscheduler run -f app.alef.study 42
sleep 25
adb shell am start -W app.alef.study/.Main
sleep 8
snapshot
adb logcat -d -s AlefTest > trace.txt
tail -30 trace.txt
grep -q 'Mis barajas' trace.txt
grep -q 'Fondo [0-9]' screen.xml
