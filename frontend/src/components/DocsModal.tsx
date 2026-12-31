import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

interface DocsModalProps {
  onClose: () => void;
}

export const DocsModal: React.FC<DocsModalProps> = ({ onClose }) => {
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const body = document.body;
    const root = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousRootOverflow = root.style.overflow;

    const appShell = document.querySelector(".app-shell") as HTMLElement | null;
    const backgroundElements = appShell
      ? Array.from(appShell.children).filter((child): child is HTMLElement =>
          child instanceof HTMLElement && child !== backdropRef.current
        )
      : [];
    const backgroundSnapshots = backgroundElements.map((element) => ({
      element,
      inert: element.hasAttribute("inert"),
      ariaHidden: element.getAttribute("aria-hidden"),
    }));

    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    backgroundSnapshots.forEach(({ element }) => {
      element.setAttribute("inert", "");
      element.setAttribute("aria-hidden", "true");
    });

    closeButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !closingRef.current) requestClose();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }

      body.style.overflow = previousBodyOverflow;
      root.style.overflow = previousRootOverflow;

      backgroundSnapshots.forEach(({ element, inert, ariaHidden }) => {
        if (inert) element.setAttribute("inert", "");
        else element.removeAttribute("inert");

        if (ariaHidden !== null) element.setAttribute("aria-hidden", ariaHidden);
        else element.removeAttribute("aria-hidden");
      });

      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    onClose();
  };

  return (
    <div
      ref={backdropRef}
      className={`docs-modal-backdrop ${isClosing ? "is-closing" : ""}`}
      role="presentation"
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(16, 36, 58, 0.45)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "20px",
      }}
      onClick={requestClose}
    >
      <div
        className={`docs-modal-dialog ${isClosing ? "is-closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-modal-title"
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          color: "var(--text-primary)",
          width: "100%",
          maxWidth: "780px",
          height: "min(88dvh, 760px)",
          maxHeight: "calc(100dvh - 40px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: "var(--radius-card)",
          padding: "0",
          boxShadow: "0 24px 64px rgba(15, 42, 61, 0.18), 0 4px 16px rgba(15, 42, 61, 0.08)",
          position: "relative",
          border: "1px solid rgba(255, 255, 255, 0.72)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="docs-modal-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "20px 32px",
            borderBottom: "1px solid var(--border-subtle)",
            backgroundColor: "rgba(255, 255, 255, 0.82)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <BrandLogo size={36} alt="Open Plate logo" />
            <div>
              <h2 id="docs-modal-title" style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "var(--text-primary)" }}>
                Open Plate Documentation
              </h2>
              <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                Universal File Naming Specification &amp; Workflow Guide
              </div>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            className="docs-modal-close"
            onClick={requestClose}
            style={{
              flexShrink: 0,
              background: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-sm)",
              padding: "6px",
              color: "var(--text-secondary)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast), transform var(--transition-fast)",
            }}
            aria-label="Close docs modal"
          >
            <X size={18} />
          </button>
        </div>

        <div
          className="docs-modal-content"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            overscrollBehavior: "contain",
            padding: "24px 32px 32px",
          }}
        >
          {/* Section: Standard Filename Format */}
          <section style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Standard Filename Format
            </h3>
            <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: "10px" }}>
              Open Plate creates standardized, human-readable, and machine-parsable filenames for documents, images, and data files. Meaningful words are preserved in full without abbreviation:
            </p>
            <div
              style={{
                padding: "12px 16px",
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-control)",
                fontFamily: "var(--font-mono)",
                fontSize: "13.5px",
                color: "var(--text-primary)",
                marginBottom: "8px",
              }}
            >
              <code>{"<category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>"}</code>
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Examples:
              <ul style={{ paddingLeft: "20px", marginTop: "6px" }}>
                <li><code>invoice acme.pdf</code> → <strong><code>invoice_acme_ENG_2026_11_24.pdf</code></strong></li>
              </ul>
            </div>
          </section>

          {/* Section: Categories and Language */}
          <section style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Document Categories &amp; Language Codes
            </h3>
            <ul style={{ paddingLeft: "20px", fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              <li>
                <strong>Document Categories</strong>: <code>ticket</code>, <code>invoice</code>, <code>report</code>, <code>audio</code>, <code>image</code>, <code>video</code>, <code>document</code>, <code>archive</code>, <code>other</code>.
              </li>
              <li>
                <strong>Language Code</strong>: Placed before the date as a 3-letter uppercase code (e.g. <code>ENG</code>, <code>TAM</code>, <code>KOR</code>, with <code>UND</code> for undetermined). Default is <code>ENG</code>.
              </li>
            </ul>
          </section>

          {/* Section: Date Code (YYYY_MM_DD) */}
          <section style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Deterministic Date Coding (YYYY_MM_DD)
            </h3>
            <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: "8px" }}>
              The timestamp segment uses the standardized <strong>YYYY_MM_DD</strong> format:
            </p>
            <ul style={{ paddingLeft: "20px", fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              <li><strong>YYYY</strong>: 4-digit year (e.g. <code>2026</code>).</li>
              <li><strong>MM</strong>: 2-digit month (e.g. <code>11</code> for November, <code>01</code> for January).</li>
              <li><strong>DD</strong>: 2-digit day of the month (e.g. <code>24</code> for 24th, <code>05</code> for 5th).</li>
              <li>For 24 November 2026, the generated date code is <strong><code>2026_11_24</code></strong>.</li>
            </ul>
          </section>

          {/* Section: Full Word Preservation & Extension Fallback */}
          <section style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Full-Word Preservation &amp; NAKF Extension Fallback
            </h3>
            <ul style={{ paddingLeft: "20px", fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              <li>
                <strong>Full descriptive words</strong>: Meaningful words are kept intact (e.g. <code>train_ticket</code> instead of <code>trn_tckt</code>). No consonant reduction on ordinary words.
              </li>
              <li>
                <strong>No separate place or platform fields</strong>: Generated filenames start directly with the clear description, joined by single underscores.
              </li>
              <li>
                <strong>Extension preservation</strong>: File extensions like <code>.pdf</code>, <code>.png</code>, <code>.jpg</code>, <code>.csv</code>, and <code>.xlsx</code> are converted to lowercase and preserved.
              </li>
              <li>
                <strong>NAKF fallback</strong>: Files without an extension fallback to the standard <code>.NAKF</code> extension (e.g. <code>notes</code> → <code>notes_usen_2026_11_24.NAKF</code>).
              </li>
            </ul>
          </section>

          {/* Section: File Selection, Drag-and-Drop, and Individual Downloads */}
          <section style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              File Selection &amp; Individual File Downloads
            </h3>
            <ul style={{ paddingLeft: "20px", fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              <li>
                <strong>Choose or drag-and-drop</strong>: Select actual files from your computer. You can process them individually or together.
              </li>
              <li>
                <strong>Independent results &amp; export</strong>: Every file maintains its own card, status, copy action, and download action.
              </li>
              <li>
                <strong>Real browser downloads</strong>: Clicking "Download" exports a renamed copy with the standardized name and original file contents preserved.
              </li>
              <li>
                <strong>Original files remain unchanged</strong>: Browser downloads create copies in your download folder. Your original files on disk are never altered or deleted.
              </li>
            </ul>
          </section>

          {/* Section: Common Errors & Troubleshooting */}
          <section style={{ marginBottom: "16px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Common Errors &amp; Troubleshooting
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  Empty or whitespace-only filename (HTTP 400)
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                  Filename input cannot be blank or contain only whitespace. Provide a valid name or file.
                </div>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  Backend connection error
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                  Occurs if the Open Plate API server is not running on port 3000. Check the backend process and retry.
                </div>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  Missing file contents during download
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                  If a filename was manually entered without choosing a file from disk, the browser cannot download contents. Re-select the physical file to download a renamed copy.
                </div>
              </div>
            </div>
          </section>

          {/* Section: Account & Sign-In Flows */}
          <section style={{ marginBottom: "8px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "8px" }}>
              Account Registration &amp; Sign-In Flows
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  1. OpenPlate Email Registration (OTP Verified)
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  Enter your email address to receive a single-use 6-digit verification code (expires in 10 minutes), verify the code, and then choose a password (minimum 8 characters) to create your OpenPlate account. Requires server-side email provider configuration (<code>EMAIL_FROM</code> and <code>RESEND_API_KEY</code>, <code>SENDGRID_API_KEY</code>, or <code>EMAIL_WEBHOOK_URL</code>).
                </div>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  2. Continue with Google
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  Sign in to OpenPlate using an existing Google account via Google Identity Services. Google sign-in does not use OpenPlate email OTP and requires <code>GOOGLE_CLIENT_ID</code> plus authorized JavaScript origins configured on the server.
                </div>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)", marginBottom: "2px" }}>
                  Offline Naming
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  All filename standardization, decoding, validation, and local history remain 100% functional without signing in.
                </div>
              </div>
            </div>
          </section>

          <style>{`
            @keyframes docsBackdropIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes docsDialogIn {
              from { opacity: 0; transform: translateY(10px) scale(0.985); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes docsBackdropOut {
              from { opacity: 1; }
              to { opacity: 0; }
            }
            @keyframes docsDialogOut {
              from { opacity: 1; transform: translateY(0) scale(1); }
              to { opacity: 0; transform: translateY(6px) scale(0.985); }
            }
            .docs-modal-backdrop {
              animation: docsBackdropIn var(--transition-normal);
            }
            .docs-modal-dialog {
              animation: docsDialogIn var(--transition-slow);
            }
            .docs-modal-backdrop.is-closing {
              animation: docsBackdropOut 180ms var(--ease-smooth) forwards;
            }
            .docs-modal-dialog.is-closing {
              animation: docsDialogOut 180ms var(--ease-smooth) forwards;
            }
            .docs-modal-close:hover,
            .docs-modal-close:focus-visible {
              background: #111827;
              color: #FFFFFF;
              border-color: #111827;
              transform: translateY(-1px);
            }
            @media (prefers-reduced-motion: reduce) {
              .docs-modal-backdrop,
              .docs-modal-dialog,
              .docs-modal-backdrop.is-closing,
              .docs-modal-dialog.is-closing {
                animation: none !important;
              }
            }
            @media (max-width: 640px) {
              .docs-modal-header {
                padding: 14px 16px !important;
              }
              .docs-modal-content {
                padding: 18px 16px 24px !important;
              }
            }
          `}</style>
        </div>
      </div>
    </div>
  );
};

export default DocsModal;
