package app.alef.study;

// Separate JobService instance so a push cannot replace periodic job 42's worker.
public final class PushJob extends Delivery {}
