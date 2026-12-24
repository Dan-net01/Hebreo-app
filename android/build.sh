set -euo pipefail
B="$ANDROID_HOME/build-tools/35.0.0"
J="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p out/{src,classes,dex,assets}
cp android/Main.java out/src/
PIN=$(cut -d '"' -f2 < <(grep '^export const PUBLICATION_KEY=' js/publication-config.js))
sed "s|PUBLICATION_PIN|$PIN|" android/Delivery.java >out/src/Delivery.java
sed 's/if(!navigator.onLine){/if(false){/' movil/Hebreo-Alef.html >out/assets/index.html
cd out
sudo apt-get update -qq
sudo apt-get install -y libbcprov-java
cp /usr/share/java/bcprov.jar bc.jar
zip -dq bc.jar 'META-INF/versions/*' 'module-info.class' || true
javac --release 11 -cp "$J:bc.jar" -d classes src/*.java
"$B/d8" --min-api 33 --lib "$J" --output dex bc.jar classes/app/alef/study/*.class
"$B/aapt2" link -I "$J" --manifest ../android/AndroidManifest.xml -A assets -o app.apk
zip -jq app.apk dex/classes*.dex
"$B/zipalign" -f 4 app.apk aligned.apk
keytool -genkeypair -alias test -keystore test.p12 -storepass temporary -keyalg RSA -keysize 3072 -validity 365 -dname "CN=Alef test"
"$B/apksigner" sign --ks test.p12 --ks-pass pass:temporary --out Hebreo-Alef.apk aligned.apk
"$B/apksigner" verify --verbose Hebreo-Alef.apk
sha256sum Hebreo-Alef.apk
