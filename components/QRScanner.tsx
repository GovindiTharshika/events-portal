"use client";

import { useEffect, useState, useRef } from "react";
import {
  Html5Qrcode,
  Html5QrcodeScannerState,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { processScan } from "@/app/actions/scan";

export default function QRScanner({ eventId }: { eventId: string }) {
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isProcessingRef = useRef(false);
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPromiseRef = useRef<Promise<void> | null>(null);

  const restartCamera = () => {
    setCameraError(null);
    setScanResult(null);
    setRetryCount((prev) => prev + 1);
  };

  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);

  useEffect(() => {
    let isUnmounted = false;

    const getRegistrationIdFromPayload = (payload: unknown): string | null => {
      if (!payload || typeof payload !== "object") {
        return null;
      }

      const p = payload as {
        registrationId?: unknown;
        r_id?: unknown;
      };

      if (typeof p.registrationId === "string" && p.registrationId.trim()) {
        return p.registrationId;
      }

      if (typeof p.r_id === "string" && p.r_id.trim()) {
        return p.r_id;
      }

      return null;
    };

    const getEventIdFromPayload = (payload: unknown): string | null => {
      if (!payload || typeof payload !== "object") {
        return null;
      }

      const p = payload as {
        eventId?: unknown;
        e_id?: unknown;
      };

      if (typeof p.eventId === "string" && p.eventId.trim()) {
        return p.eventId;
      }

      if (typeof p.e_id === "string" && p.e_id.trim()) {
        return p.e_id;
      }

      return null;
    };

    const stopAndClearScanner = async (scanner: Html5Qrcode | null) => {
      if (!scanner) return;

      try {
        const state = scanner.getState();
        if (
          state === Html5QrcodeScannerState.SCANNING ||
          state === Html5QrcodeScannerState.PAUSED
        ) {
          await scanner.stop();
        }
      } catch {
        // Ignore stop errors during teardown.
      }

      try {
        await scanner.clear();
      } catch {
        // Ignore clear errors during teardown.
      }
    };

    if (!window.isSecureContext) {
      setCameraError(
        "Camera needs HTTPS or localhost. Open this app on a secure origin.",
      );
      setIsStartingCamera(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser does not support camera access.");
      setIsStartingCamera(false);
      return;
    }

    const startScanner = async () => {
      setIsStartingCamera(true);
      setCameraError(null);
      const scanner = new Html5Qrcode("reader", false);
      scannerRef.current = scanner;

      const scanBoxSize = Math.min(
        280,
        Math.max(180, Math.floor(window.innerWidth * 0.62)),
      );

      const config = {
        fps: 10,
        qrbox: { width: scanBoxSize, height: scanBoxSize },
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      };

      const onScanSuccess = async (decodedText: string) => {
        if (isProcessingRef.current) return;

        isProcessingRef.current = true;
        setIsProcessing(true);
        scannerRef.current?.pause(true);

        try {
          const payload = JSON.parse(decodedText);

          const scannedRegistrationId = getRegistrationIdFromPayload(payload);
          const scannedEventId = getEventIdFromPayload(payload);

          if (!scannedRegistrationId) {
            if (!isUnmounted) {
              setScanResult({ success: false, message: "Invalid QR Format" });
            }
            return;
          }

          if (scannedEventId && scannedEventId !== eventId) {
            if (!isUnmounted) {
              setScanResult({
                success: false,
                message: "This ticket belongs to a different event.",
              });
            }
            return;
          }

          const result = await processScan(eventId, scannedRegistrationId);
          if (!isUnmounted) setScanResult(result);
        } catch {
          if (!isUnmounted) {
            setScanResult({ success: false, message: "Unrecognized QR Code" });
          }
        }

        if (resumeTimeoutRef.current) {
          clearTimeout(resumeTimeoutRef.current);
        }

        resumeTimeoutRef.current = setTimeout(() => {
          if (!isUnmounted) setScanResult(null);
          isProcessingRef.current = false;
          setIsProcessing(false);
          scannerRef.current?.resume();
        }, 2500);
      };

      try {
        await scanner.start(
          { facingMode: "environment" },
          config,
          onScanSuccess,
          () => {
            // Ignore background frame decode failures.
          },
        );
      } catch {
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) {
            throw new Error("No camera found");
          }

          await scanner.start(
            { deviceId: { exact: cameras[0].id } },
            config,
            onScanSuccess,
            () => {
              // Ignore background frame decode failures.
            },
          );
        } catch {
          if (!isUnmounted) {
            setCameraError(
              "Unable to start camera. Allow camera permission in your browser and OS privacy settings, then retry.",
            );
          }
        }
      }

      if (!isUnmounted) {
        setIsStartingCamera(false);
      } else {
        await stopAndClearScanner(scanner);
        if (scannerRef.current === scanner) {
          scannerRef.current = null;
        }
      }
    };

    const startPromise = startScanner();
    startPromiseRef.current = startPromise;

    // Cleanup function when the component unmounts (leaving the page)
    return () => {
      isUnmounted = true;

      if (resumeTimeoutRef.current) {
        clearTimeout(resumeTimeoutRef.current);
        resumeTimeoutRef.current = null;
      }

      const scannerAtCleanup = scannerRef.current;
      scannerRef.current = null;

      void (async () => {
        try {
          await startPromiseRef.current;
        } catch {
          // Ignore start errors during teardown.
        }
        await stopAndClearScanner(scannerAtCleanup);
      })();
    };
  }, [eventId, retryCount]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      {/* Camera viewport */}
      <div className="relative overflow-hidden rounded-[24px] bg-[#0C0E1A]">
        <div
          id="reader"
          className="min-h-[300px] sm:min-h-[340px] [&>div]:!w-full [&_canvas]:h-full [&_canvas]:w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
        ></div>
        {isStartingCamera && !cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[#C9CEEA]">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            <span className="text-sm">Starting camera…</span>
          </div>
        )}
      </div>

      {cameraError && (
        <div className="flex animate-pop flex-col gap-3 rounded-[20px] bg-[#FDF3E2] p-4 text-[#8A4B0F]">
          <p className="text-[15px] font-semibold">{cameraError}</p>
          <button
            type="button"
            onClick={restartCamera}
            className="press h-11 rounded-full bg-brand-ink px-5 text-[15px] font-bold text-white"
          >
            Retry camera
          </button>
        </div>
      )}

      {/* Scan result */}
      {scanResult && (
        <div
          role="status"
          aria-live="assertive"
          className={`animate-sheet rounded-[24px] px-5 py-6 text-white ${
            scanResult.success ? "bg-seat-ok" : "bg-destructive"
          }`}
        >
          <p className="text-[28px] font-extrabold leading-none tracking-[-0.04em]">
            {scanResult.success ? "Checked in" : "Not checked in"}
          </p>
          <p className="mt-2 text-base font-semibold opacity-95">{scanResult.message}</p>
        </div>
      )}
    </div>
  );
}
