package app.alef.study;

import android.app.job.*;
import android.content.*;
import com.google.firebase.messaging.*;

public final class Push extends FirebaseMessagingService {
    static synchronized void subscribe(Context context) {
        SharedPreferences prefs = context.getSharedPreferences("sync", 0);
        if (PilotProbe.PACKAGE.equals(context.getPackageName())) {
            String id = prefs.getString("probeId", null);
            if (id == null) {
                id = java.util.UUID.randomUUID().toString().substring(0, 8);
                prefs.edit().putString("probeId", id).apply();
            }
            FirebaseMessaging.getInstance().subscribeToTopic(PilotProbe.topic(id))
                .addOnCompleteListener(t -> prefs.edit().putBoolean("probeReady", t.isSuccessful()).apply());
        }
        FirebaseMessaging.getInstance().subscribeToTopic("alef-catalog-v1")
            .addOnCompleteListener(t -> prefs.edit()
                .putString("push", t.isSuccessful() ? "activo" : "pendiente").apply());
    }
    @Override public void onNewToken(String token) { subscribe(this); }
    @Override public void onDeletedMessages() { schedule(this, 0); }

    @Override public void onMessageReceived(RemoteMessage message) {
        if ("pilot-check".equals(message.getData().get("event"))) {
            SharedPreferences prefs = getSharedPreferences("sync", 0);
            String run = message.getData().get("run");
            if (!PilotProbe.accept(getPackageName(), prefs.getString("probeId", ""),
                    message.getFrom(), run)) return;
            boolean awake = getSystemService(android.os.PowerManager.class).isInteractive();
            String receipt = "#" + run + (awake ? " · interactivo" : " · en reposo");
            prefs.edit().putString("probeStatus", receipt + " · recibido").commit();
            android.os.PersistableBundle extras = new android.os.PersistableBundle();
            extras.putString("receipt", receipt);
            getSystemService(JobScheduler.class).schedule(
                new JobInfo.Builder(44, new ComponentName(this, ProbeJob.class))
                    .setExtras(extras).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
            return;
        }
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
