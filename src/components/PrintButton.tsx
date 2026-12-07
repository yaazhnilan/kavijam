"use client";

/** Opens the browser's print window, where the book can be saved as a PDF. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primary">
      Save as PDF or print
    </button>
  );
}
