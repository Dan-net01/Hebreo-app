package app.alef.study;

final class PilotProbe {
    static final String PACKAGE = "app.alef.study.pilot";
    static String topic(String id) { return "alef-pilot-" + id; }
    static boolean accept(String pkg, String id, String from, String run) {
        return PACKAGE.equals(pkg) && id.matches("[a-f0-9]{8}") &&
            ("/topics/" + topic(id)).equals(from) && run != null && run.matches("[1-9][0-9]{0,9}");
    }
}
