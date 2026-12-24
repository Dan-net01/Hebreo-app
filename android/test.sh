set -eu
adb install Hebreo-Alef.apk
adb shell am start -W app.alef.study/.Main
sleep 14
snapshot(){
 adb shell uiautomator dump /sdcard/screen.xml
 adb exec-out cat /sdcard/screen.xml >screen.xml
 grep -oE 'text="[^"]+"' screen.xml | head -14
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
