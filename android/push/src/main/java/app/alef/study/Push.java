package app.alef.study;

import android.app.job.*;
import android.content.*;
import com.google.firebase.messaging.*;

public final class Push extends FirebaseMessagingService {
    static void subscribe(Context context) {
        SharedPreferences prefs = context.getSharedPreferences("sync", 0);
        FirebaseMessaging.getInstance().subscribeToTopic("alef-catalog-v1")
            .addOnCompleteListener(t -> prefs.edit()
                .putString("push", t.isSuccessful() ? "activo" : "pendiente").apply());
    }
    @Override public void onNewToken(String token) { subscribe(this); }
    @Override public void onDeletedMessages() { schedule(this, 0); }

    @Override public void onMessageReceived(RemoteMessage message) {
        if (!"/topics/alef-catalog-v1".equals(message.getFrom())
            || !"catalog-v1".equals(message.getData().get("event"))) return;
        String count = message.getData().get("count");
        if (count == null || !count.matches("[1-9][0-9]{0,2}")) return;
        schedule(this, Integer.parseInt(count));
    }
    static void schedule(Context context, int count) {
        SharedPreferences prefs = context.getSharedPreferences("sync", 0);
        if (count > 0 && prefs.getInt("count", 0) >= count) return;
        android.os.PersistableBundle data = new android.os.PersistableBundle();
        data.putInt("target", count);
        int result = context.getSystemService(JobScheduler.class).schedule(
            new JobInfo.Builder(43, new ComponentName(context, PushJob.class))
                .setExtras(data).setPersisted(true)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setBackoffCriteria(30000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
        if (result != JobScheduler.RESULT_SUCCESS)
            android.util.Log.w("AlefTest", "Push deferred to periodic sync");
    }
}
