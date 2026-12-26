package app.alef.study;
import android.content.*;

// ADB-only trigger compiled out of the release APK.
public final class DebugSync extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        Push.schedule(context, 0);
    }
}
