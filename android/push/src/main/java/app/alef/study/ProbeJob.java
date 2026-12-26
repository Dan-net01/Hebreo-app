package app.alef.study;

import android.app.job.*;
import android.content.SharedPreferences;

// Independent of publication job 43. A diagnostic never sets a catalog target.
public final class ProbeJob extends JobService {
    private Thread worker;
    @Override public boolean onStartJob(JobParameters params) {
        if (!PilotProbe.PACKAGE.equals(getPackageName())) return false;
        String receipt = params.getExtras().getString("receipt");
        worker = new Thread(() -> {
            String suffix;
            try {
                Delivery.sync(this, true);
                suffix = " · verificado";
            } catch (Exception error) {
                suffix = " · fallo de catálogo";
            }
            String result = receipt + suffix;
            Thread current = Thread.currentThread();
            getMainExecutor().execute(() -> {
                if (worker != current) return;
                SharedPreferences prefs = getSharedPreferences("sync", 0);
                if ((receipt + " · recibido").equals(prefs.getString("probeStatus", "")))
                    prefs.edit().putString("probeStatus", result).apply();
                jobFinished(params, false);
            });
        });
        worker.start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        worker = null;
        return false;
    }
}
