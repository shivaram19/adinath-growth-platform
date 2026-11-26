package in.adinath.verify;

/** A single invariant violation with machine-readable evidence. */
public record Violation(String invariant, String message, String evidence) {}
