package app.alef.study;

public class PilotProbeTest {
    public static void main(String[] args) {
        String pkg = PilotProbe.PACKAGE, id = "12ab34cd", src = "/topics/alef-pilot-" + id;
        if (!PilotProbe.accept(pkg, id, src, "101") ||
            PilotProbe.accept("app.alef.study", id, src, "101") ||
            PilotProbe.accept(pkg, "12345678", src, "101") ||
            PilotProbe.accept(pkg, id, "/topics/alef-catalog-v1", "101") ||
            PilotProbe.accept(pkg, id, src, null) ||
            PilotProbe.accept(pkg, id, src, "0") ||
            PilotProbe.accept(pkg, id, src, "1\nfoo") ||
            PilotProbe.accept(pkg, "", "/topics/alef-pilot-", "1"))
            throw new AssertionError("Pilot probe filter");
    }
}
