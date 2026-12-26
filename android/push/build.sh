set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build/alef/{java,assets}
pin=$(cut -d '"' -f2 < <(grep '^export const PUBLICATION_KEY=' ../../js/publication-config.js))
test "${#pin}" = 60
sed "s|PUBLICATION_PIN|$pin|" ../Delivery.java >build/alef/java/Delivery.java
sed '/super.onCreate(b);/a\  Push.subscribe(this);' ../Main.java >build/alef/java/Main.java
sed 's/if(!navigator.onLine){/if(false){/' ../../movil/Hebreo-Alef.html >build/alef/assets/index.html
case "${1:-debug}" in
  debug|release) ;;
  pilot-check) [[ ${ALEF_PILOT:-0} == 1 && -z ${ALEF_STORE:-} ]] || exit 2 ;;
  *) exit 2 ;;
esac
if [[ ${1:-debug} == debug ]]; then python3 test_config.py; fi
if [[ ${1:-debug} == debug ]]; then python3 check_config.py debug; else python3 check_config.py release; fi
python3 - <<'PY'
import os
from pathlib import Path
manifest=Path('../AndroidManifest.xml').read_text().replace(' package="app.alef.study"','')
if os.getenv('ALEF_PILOT') == '1':
    manifest=manifest.replace('Hebreo Alef · Prueba','Hebreo Alef · Firebase')
manifest=manifest.replace('</application>','''
  <service android:name=".Push" android:exported="false">
   <intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT"/></intent-filter>
  </service>
  <service android:name=".ProbeJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="true"/>
  <service android:name=".PushJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="true"/>
 </application>''')
Path('build/alef/AndroidManifest.xml').write_text(manifest)
PY
if [[ ${1:-debug} == release ]]; then
  : "${ALEF_STORE:?}" "${ALEF_PASSWORD:?}" "${ALEF_ALIAS:?}" "${ALEF_KEY_PASSWORD:?}"
  gradle --no-daemon assembleRelease
elif [[ ${1:-debug} == pilot-check ]]; then
  gradle --no-daemon assembleRelease
else
  gradle --no-daemon assembleDebug
fi
