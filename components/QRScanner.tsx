"use client";

import { useEffect, useState, useRef } from "react";
import {
  Html5Qrcode,
  Html5QrcodeScannerState,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { processScan } from "@/app/actions/scan";

type QRScannerProps = {
  eventId: string;
  mode?: "standard" | "kiosk";
  eventTitle?: string;
  onChangeEvent?: () => void;
};

function getCameraErrorMessage(error: unknown, fallbackError?: unknown) {
  const detail = [error, fallbackError]
    .map((value) =>
      value instanceof Error ? `${value.name} ${value.message}` : String(value),
    )
    .join(" ");

  if (
    /NotAllowedError|permission denied|permission.*denied|denied.*permission/i.test(
      detail,
    )
  ) {
    return "Camera permission was denied. Allow camera access in your browser and device settings, then retry.";
  }

  if (/NotFoundError|DevicesNotFoundError|no camera|camera.*not found/i.test(detail)) {
    return "No camera is available on this device. Connect or enable a camera, then retry.";
  }

  return "Unable to start the camera. Check camera permissions and device settings, then retry.";
}

export default function QRScanner({
  eventId,
  mode = "standard",
  eventTitle,
  onChangeEvent,
}: QRScannerProps) {
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isProcessingRef = useRef(false);
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const isKiosk = mode === "kiosk";

  const restartCamera = () => {
    setCameraError(null);
    setScanResult(null);
    setRetryCount((prev) => prev + 1);
  };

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
        scanner.pause(true);

        let result = { success: false, message: "Unrecognized QR Code" };
        let isValidJson = true;
        let payload: unknown;
        try {
          payload = JSON.parse(decodedText);
        } catch {
          isValidJson = false;
        }

        if (isValidJson) {
          try {
            const scannedRegistrationId =
              getRegistrationIdFromPayload(payload);
            const scannedEventId = getEventIdFromPayload(payload);

            if (!scannedRegistrationId) {
              result = { success: false, message: "Invalid QR Format" };
            } else if (scannedEventId && scannedEventId !== eventId) {
              result = {
                success: false,
                message: "This ticket belongs to a different event.",
              };
            } else {
              result = await processScan(eventId, scannedRegistrationId);
            }
          } catch (error) {
            console.error("Ticket scan failed", error);
            result = {
              success: false,
              message: "Unable to process this ticket. Please try again.",
            };
          }
        }

        if (isUnmounted) {
          isProcessingRef.current = false;
          return;
        }

        setScanResult(result);

        if (resumeTimeoutRef.current) {
          clearTimeout(resumeTimeoutRef.current);
        }

        resumeTimeoutRef.current = setTimeout(() => {
          if (!isUnmounted) {
            setScanResult(null);
          }
          isProcessingRef.current = false;
          scanner.resume();
        }, isKiosk ? 3000 : 2500);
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
      } catch (initialStartError) {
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
        } catch (fallbackError) {
          if (!isUnmounted) {
            setCameraError(
              getCameraErrorMessage(initialStartError, fallbackError),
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
  }, [eventId, isKiosk, retryCount]);

  return (
    <div
      className={
        isKiosk
          ? "fixed inset-0 z-50 flex min-h-screen w-full flex-col items-center gap-5 overflow-y-auto bg-[#0C0E1A] p-4 text-white sm:justify-center sm:p-8"
          : "flex w-full max-w-md flex-col gap-4"
      }
    >
      {isKiosk && (
        <div className="flex w-full max-w-2xl items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[32px]">
              {eventTitle ?? "Self-service check-in"}
            </h1>
            <p className="mt-1 text-[15px] text-[#C9CEEA]">
              Hold your ticket QR code in front of the camera.
            </p>
          </div>
          {onChangeEvent && (
            <button
              type="button"
              onClick={onChangeEvent}
              className="press h-10 shrink-0 rounded-full border border-white/25 px-4 text-sm font-semibold text-white hover:bg-white/10"
            >
              Change event
            </button>
          )}
        </div>
      )}

      {/* Camera viewport */}
      <div
        className={`relative w-full overflow-hidden bg-[#0C0E1A] ${
          isKiosk ? "max-w-2xl rounded-[24px]" : "rounded-[12px] border border-edge"
        }`}
      >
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

      {cameraError &&
        (isKiosk ? (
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
        ) : (
          <div className="flex animate-pop flex-col items-start gap-4 border-l-2 border-low pl-4">
            <p role="alert" className="text-sm">
              {cameraError}
            </p>
            <button type="button" onClick={restartCamera} className="btn-line h-9">
              Retry camera
            </button>
          </div>
        ))}

      {/* Scan result */}
      {scanResult && (
        <div
          role="status"
          aria-live="assertive"
          className={
            isKiosk
              ? `fixed inset-0 z-[60] flex flex-col items-center justify-center p-8 text-center text-white ${
                  scanResult.success ? "bg-seat-ok" : "bg-seat-full"
                }`
              : `animate-pop rounded-[12px] px-5 py-5 text-white ${
                  scanResult.success ? "bg-seat-ok" : "bg-seat-full"
                }`
          }
        >
          <p
            className={
              isKiosk
                ? "text-[44px] font-extrabold leading-none tracking-[-0.04em] sm:text-[64px]"
                : "text-[26px] font-light leading-none tracking-[-0.02em]"
            }
          >
            {scanResult.success ? "Checked in" : "Not checked in"}
          </p>
          <p
            className={
              isKiosk
                ? "mt-4 text-xl font-semibold opacity-95 sm:text-2xl"
                : "mt-2.5 text-sm font-normal opacity-95"
            }
          >
            {scanResult.message}
          </p>
        </div>
      )}
    </div>
  );
}
