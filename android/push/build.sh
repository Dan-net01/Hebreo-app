set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build/alef/{java,assets}
pin=$(cut -d '"' -f2 < <(grep '^export const PUBLICATION_KEY=' ../../js/publication-config.js))
test "${#pin}" = 60
sed "s|PUBLICATION_PIN|$pin|" ../Delivery.java >build/alef/java/Delivery.java
sed '/super.onCreate(b);/a\  Push.subscribe(this);' ../Main.java >build/alef/java/Main.java
sed 's/if(!navigator.onLine){/if(false){/' ../../movil/Hebreo-Alef.html >build/alef/assets/index.html
python3 - <<'PY'
from pathlib import Path
import json,os
cfg=json.loads(Path('google-services.json').read_text())
if os.getenv('FCM_PROJECT') != cfg['project_info']['project_id']:
    raise SystemExit('Firebase project mismatch')
manifest=Path('../AndroidManifest.xml').read_text().replace(' package="app.alef.study"','')
manifest=manifest.replace('</application>','''
  <service android:name=".Push" android:exported="false">
   <intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT"/></intent-filter>
  </service>
  <service android:name=".PushJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="true"/>
 </application>''')
Path('build/alef/AndroidManifest.xml').write_text(manifest)
PY
if [[ ${1:-debug} == release ]]; then
  : "${ALEF_STORE:?}" "${ALEF_PASSWORD:?}" "${ALEF_ALIAS:?}" "${ALEF_KEY_PASSWORD:?}"
  gradle --no-daemon assembleRelease
else
  gradle --no-daemon assembleDebug
fi
