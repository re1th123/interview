/**
 * useVisualMetrics - Client-side visual analysis using MediaPipe Face Landmarker
 *
 * ALL processing happens CLIENT-SIDE in the browser using MediaPipe.
 * ZERO paid API calls, ZERO usage-based billing, NO rate limits.
 *
 * This is both the FREE path (no server-side processing needed) and the
 * privacy-preserving path (only DERIVED METRICS leave the device, never raw frames).
 *
 * CRITICAL: This hook MUST NOT run unless visual consent was explicitly granted.
 * If consent is not granted, return immediately without any processing.
 *
 * MediaPipe Face Landmarker is free, open-source, and runs entirely in the browser.
 * No API key required. No usage-based billing.
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Configuration
const SAMPLE_RATE_FPS = 3; // Sample 3 frames per second (low, sufficient for this use case)
const MIN_CONFIDENCE = 0.5; // Minimum detection confidence to include frame
const MIN_USABLE_RATIO = 0.5; // At least 50% of frames must be usable
const GAZE_ANGLE_THRESHOLD = 15; // Degrees - within this is "looking at camera"
const ROLLING_WINDOW_MS = 10000; // 10-second rolling window
const MIN_BLINKS_PER_MINUTE = 10;
const MAX_BLINKS_PER_MINUTE = 30;
const NORMAL_BLINK_RANGE = { min: 15, max: 20 };

// Eye landmark indices for MediaPipe Face Landmarker
const LEFT_EYE_INDICES = {
  upper: [246, 161, 160, 159, 158, 157, 173],
  lower: [33, 7, 163, 144, 145, 153, 154],
  iris: [468, 469, 470, 471, 472],
};
const RIGHT_EYE_INDICES = {
  upper: [466, 386, 385, 384, 383, 382, 398],
  lower: [263, 249, 390, 373, 374, 380, 381],
  iris: [473, 474, 475, 476, 477],
};

const MOUTH_INDICES = {
  upper: [13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95],
  corners: [61, 185, 40, 39, 37, 269, 270, 409, 291],
};

interface FrameResult {
  timestamp: number;
  confidence: number;
  gazeOnCamera: boolean;
  blinkDetected: boolean;
  smileDetected: boolean;
}

interface VisualMetricsOutput {
  eyeContactPercentage: number | null;
  blinkRate: number | null;
  blinkRateContext: string | null;
  smileFrequency: number | null;
  engagementScore: number | null;
  confidenceRatio: number;
  usable: boolean;
  lastUpdated: string | null;
}

/**
 * Compute Eye Aspect Ratio (EAR) for blink detection
 * EAR = (vertical distance) / (horizontal distance)
 */
function computeEAR(landmarks: { x: number; y: number; z: number }[], eyeIndices: { upper: number[]; lower: number[] }): number {
  const upperPoints = eyeIndices.upper.map(i => landmarks[i]);
  const lowerPoints = eyeIndices.lower.map(i => landmarks[i]);

  if (upperPoints.some(p => !p) || lowerPoints.some(p => !p)) {
    return 0;
  }

  // Average vertical distance
  let verticalSum = 0;
  for (let i = 0; i < Math.min(upperPoints.length, lowerPoints.length); i++) {
    const dy = (lowerPoints[i]?.y ?? 0) - (upperPoints[i]?.y ?? 0);
    verticalSum += Math.abs(dy);
  }
  const verticalDist = verticalSum / upperPoints.length;

  // Horizontal distance (between first and last lower points)
  const horizontalDist = Math.abs((lowerPoints[0]?.x ?? 0) - (lowerPoints[lowerPoints.length - 1]?.x ?? 0));

  if (horizontalDist === 0) return 0;
  return verticalDist / horizontalDist;
}

/**
 * Detect blink based on EAR threshold
 */
function detectBlink(ear: number, threshold: number = 0.2): boolean {
  return ear < threshold;
}

/**
 * Compute gaze direction from iris position relative to eye corners
 */
function computeGazeAngle(landmarks: { x: number; y: number; z: number }[], leftEye: typeof LEFT_EYE_INDICES, rightEye: typeof RIGHT_EYE_INDICES): { horizontal: number; vertical: number } {
  // Get iris centers (approximate from iris landmarks)
  const leftIrisCenter = landmarks[468];
  const rightIrisCenter = landmarks[473];

  // Get eye corners for reference
  const leftEyeInner = landmarks[133]; // Inner corner
  const leftEyeOuter = landmarks[33]; // Outer corner
  const rightEyeInner = landmarks[362]; // Inner corner
  const rightEyeOuter = landmarks[263]; // Outer corner

  if (!leftIrisCenter || !rightIrisCenter || !leftEyeInner || !leftEyeOuter || !rightEyeInner || !rightEyeOuter) {
    return { horizontal: 0, vertical: 0 };
  }

  // Compute horizontal deviations
  const leftEyeWidth = leftEyeOuter.x - leftEyeInner.x;
  const rightEyeWidth = rightEyeOuter.x - rightEyeInner.x;

  if (leftEyeWidth === 0 || rightEyeWidth === 0) {
    return { horizontal: 0, vertical: 0 };
  }

  // Iris position relative to eye (0.5 = center)
  const leftIrisRel = (leftIrisCenter.x - leftEyeInner.x) / leftEyeWidth - 0.5;
  const rightIrisRel = (rightIrisCenter.x - rightEyeInner.x) / rightEyeWidth - 0.5;

  // Average horizontal deviation
  const horizontalRel = (leftIrisRel + rightIrisRel) / 2;

  // Convert to approximate angle (rough approximation)
  // Assuming typical camera FOV of ~60 degrees, max deviation ~30 degrees
  const horizontalAngle = horizontalRel * 30;

  // Vertical (simplified - using y position)
  const avgIrisY = (leftIrisCenter.y + rightIrisCenter.y) / 2;
  const avgEyeY = ((leftEyeInner.y + leftEyeOuter.y) / 2 + (rightEyeInner.y + rightEyeOuter.y) / 2) / 2;
  const verticalRel = avgEyeY - avgIrisY;
  const verticalAngle = verticalRel * 30;

  return { horizontal: Math.abs(horizontalAngle), vertical: Math.abs(verticalAngle) };
}

/**
 * Detect smile based on mouth corner geometry
 */
function detectSmile(landmarks: { x: number; y: number; z: number }[], mouthIndices: typeof MOUTH_INDICES): boolean {
  const leftCorner = landmarks[61];
  const rightCorner = landmarks[291];
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];

  if (!leftCorner || !rightCorner || !upperLip || !lowerLip) {
    return false;
  }

  // Mouth width
  const mouthWidth = Math.abs(rightCorner.x - leftCorner.x);

  // Mouth height (lip separation)
  const mouthHeight = Math.abs(lowerLip.y - upperLip.y);

  // Smile ratio: wide mouth with moderate height
  // Raised corners relative to mouth center
  const mouthCenterY = (leftCorner.y + rightCorner.y) / 2;
  const cornersRaised = (mouthCenterY - leftCorner.y) + (mouthCenterY - rightCorner.y);

  // If corners are raised (y decreases upward), this indicates smile
  // Also check mouth width to height ratio
  const aspectRatio = mouthWidth / (mouthHeight + 0.01);

  // Smile: aspect ratio > 5 and/or corners raised
  return aspectRatio > 6 || cornersRaised > 0.01;
}

/**
 * Compute engagement score (simple heuristic, clearly documented)
 * This is NOT a validated psychological measure - it's a rough heuristic
 * combining eye contact, blink rate, and smile data.
 */
function computeEngagementScore(
  eyeContactPct: number | null,
  blinkRate: number | null,
  smileFreq: number | null
): number | null {
  // Need at least one metric
  if (eyeContactPct === null && blinkRate === null && smileFreq === null) {
    return null;
  }

  let score = 50; // Start at neutral
  let factors = 0;

  // Eye contact: 0-100% -> contributes up to +/- 25 points
  if (eyeContactPct !== null) {
    factors++;
    // 60%+ eye contact is good, below 40% suggests disengagement
    if (eyeContactPct >= 60) {
      score += 25 * ((eyeContactPct - 60) / 40);
    } else if (eyeContactPct < 40) {
      score -= 25 * ((40 - eyeContactPct) / 40);
    }
  }

  // Blink rate: normal range is 15-20/min
  // Elevated (>25) suggests stress, suppressed (<10) suggests concentration or disengagement
  if (blinkRate !== null) {
    factors++;
    if (blinkRate >= NORMAL_BLINK_RANGE.min && blinkRate <= NORMAL_BLINK_RANGE.max) {
      score += 15; // Normal blink rate
    } else if (blinkRate > MAX_BLINKS_PER_MINUTE) {
      score -= 15; // Elevated - stress
    } else if (blinkRate < MIN_BLINKS_PER_MINUTE) {
      score -= 10; // Suppressed - could be concentration or disengagement
    }
  }

  // Smile frequency: moderate smiling suggests engagement
  if (smileFreq !== null) {
    factors++;
    // Some smiling (5-30%) is normal for engagement
    if (smileFreq >= 5 && smileFreq <= 30) {
      score += 10;
    } else if (smileFreq > 30) {
      score -= 5; // Excessive might be nervous laughter
    } else if (smileFreq < 5) {
      score -= 5; // Very low might be stress
    }
  }

  if (factors === 0) return null;

  // Normalize to 0-100
  return Math.max(0, Math.min(100, score));
}

export function useVisualMetrics() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const visualConsented = useSessionStore((s) => s.consentSettings.visualAnalysis);
  const setVisual = useMetricsStore((s) => s.setVisual);

  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<any>(null);
  const visionModuleRef = useRef<any>(null);
  const processingRef = useRef(false);
  const frameResultsRef = useRef<FrameResult[]>([]);
  const lastProcessTimeRef = useRef(0);
  const segmentResultsRef = useRef<Map<string, FrameResult[]>>(new Map());
  const currentSegmentIdRef = useRef<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [lowPerformance, setLowPerformance] = useState(false);
  const [noVideoSignal, setNoVideoSignal] = useState(false);

  /**
   * Initialize MediaPipe Face Landmarker
   */
  const initializeLandmarker = useCallback(async () => {
    if (!visualConsented) {
      console.log('Visual metrics: Consent not granted, skipping initialization');
      return false;
    }

    try {
      const vision = await import('@mediapipe/tasks-vision');

      // Create Face Landmarker
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      const faceLandmarker = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });

      landmarkerRef.current = faceLandmarker;
      visionModuleRef.current = vision;
      console.log('Visual metrics: MediaPipe Face Landmarker initialized (FREE, client-side)');
      return true;
    } catch (err) {
      console.error('Failed to initialize MediaPipe Face Landmarker:', err);
      return false;
    }
  }, [visualConsented]);

  /**
   * Process a single video frame
   */
  const processFrame = useCallback(() => {
    if (!visualConsented || !landmarkerRef.current || !videoElementRef.current || processingRef.current) {
      return;
    }

    const video = videoElementRef.current;
    if (video.paused || video.ended || !video.videoWidth) {
      setNoVideoSignal(true);
      return;
    }
    setNoVideoSignal(false);

    // Rate limit
    const now = performance.now();
    const elapsed = now - lastProcessTimeRef.current;
    if (elapsed < 1000 / SAMPLE_RATE_FPS) {
      return;
    }
    lastProcessTimeRef.current = now;

    processingRef.current = true;

    try {
      const results = landmarkerRef.current.detectForVideo(video, now);

      if (!results.faceLandmarks || results.faceLandmarks.length === 0) {
        processingRef.current = false;
        return;
      }

      const face = results.faceLandmarks[0];
      const landmarks = face.landmarks || face;

      if (!Array.isArray(landmarks) || landmarks.length < 100) {
        processingRef.current = false;
        return;
      }

      // Get detection confidence if available
      const confidence = face.faceBlendshapes?.[0]?.score ?? 1.0;
      if (confidence < MIN_CONFIDENCE) {
        processingRef.current = false;
        return;
      }

      // Compute metrics
      const leftEAR = computeEAR(landmarks, LEFT_EYE_INDICES);
      const rightEAR = computeEAR(landmarks, RIGHT_EYE_INDICES);
      const avgEAR = (leftEAR + rightEAR) / 2;

      const blinkDetected = detectBlink(avgEAR);
      const gazeAngles = computeGazeAngle(landmarks, LEFT_EYE_INDICES, RIGHT_EYE_INDICES);
      const gazeOnCamera = Math.max(gazeAngles.horizontal, gazeAngles.vertical) < GAZE_ANGLE_THRESHOLD;

      const smileDetected = detectSmile(landmarks, MOUTH_INDICES);

      const frameResult: FrameResult = {
        timestamp: Date.now(),
        confidence,
        gazeOnCamera,
        blinkDetected,
        smileDetected,
      };

      frameResultsRef.current.push(frameResult);

      // Keep only recent frames (rolling window)
      const cutoffTime = Date.now() - ROLLING_WINDOW_MS;
      frameResultsRef.current = frameResultsRef.current.filter(f => f.timestamp > cutoffTime);

      // Also track for current segment
      if (currentSegmentIdRef.current) {
        if (!segmentResultsRef.current.has(currentSegmentIdRef.current)) {
          segmentResultsRef.current.set(currentSegmentIdRef.current, []);
        }
        segmentResultsRef.current.get(currentSegmentIdRef.current)!.push(frameResult);
      }
    } catch (err) {
      console.error('Frame processing error:', err);
    } finally {
      processingRef.current = false;
    }
  }, [visualConsented]);

  /**
   * Aggregate metrics for display
   */
  const aggregateMetrics = useCallback((): VisualMetricsOutput => {
    const frames = frameResultsRef.current;
    const cutoffTime = Date.now() - ROLLING_WINDOW_MS;
    const recentFrames = frames.filter(f => f.timestamp > cutoffTime);

    if (recentFrames.length < 5) {
      return {
        eyeContactPercentage: null,
        blinkRate: null,
        blinkRateContext: null,
        smileFrequency: null,
        engagementScore: null,
        confidenceRatio: 0,
        usable: false,
        lastUpdated: null,
      };
    }

    // Check usable ratio
    const highConfidenceFrames = recentFrames.filter(f => f.confidence >= MIN_CONFIDENCE);
    const confidenceRatio = highConfidenceFrames.length / recentFrames.length;

    if (confidenceRatio < MIN_USABLE_RATIO) {
      return {
        eyeContactPercentage: null,
        blinkRate: null,
        blinkRateContext: null,
        smileFrequency: null,
        engagementScore: null,
        confidenceRatio,
        usable: false,
        lastUpdated: new Date().toISOString(),
      };
    }

    const usableFrames = highConfidenceFrames;

    // Eye contact percentage
    const eyeContactFrames = usableFrames.filter(f => f.gazeOnCamera).length;
    const eyeContactPercentage = (eyeContactFrames / usableFrames.length) * 100;

    // Blink rate (count blinks, estimate per minute)
    // This is approximate - counting blink events, not true blink rate
    const blinkCount = usableFrames.filter(f => f.blinkDetected).length;
    const durationMinutes = ROLLING_WINDOW_MS / 60000;
    const blinkRate = blinkCount / durationMinutes;

    // Contextualize blink rate
    let blinkRateContext: string | null = null;
    if (blinkRate > MAX_BLINKS_PER_MINUTE) {
      blinkRateContext = 'Elevated (possible stress)';
    } else if (blinkRate < MIN_BLINKS_PER_MINUTE) {
      blinkRateContext = 'Suppressed (concentrating or low engagement)';
    } else if (blinkRate >= NORMAL_BLINK_RANGE.min && blinkRate <= NORMAL_BLINK_RANGE.max) {
      blinkRateContext = 'Normal range';
    }

    // Smile frequency
    const smileFrames = usableFrames.filter(f => f.smileDetected).length;
    const smileFrequency = (smileFrames / usableFrames.length) * 100;

    // Engagement score (heuristic)
    const engagementScore = computeEngagementScore(eyeContactPercentage, blinkRate, smileFrequency);

    return {
      eyeContactPercentage,
      blinkRate: Math.round(blinkRate),
      blinkRateContext,
      smileFrequency,
      engagementScore,
      confidenceRatio,
      usable: true,
      lastUpdated: new Date().toISOString(),
    };
  }, []);

  /**
   * Start processing loop
   */
  const startProcessing = useCallback(async (videoElement: HTMLVideoElement) => {
    if (!visualConsented) {
      console.log('Visual metrics: Consent not granted, not starting');
      return;
    }

    videoElementRef.current = videoElement;

    const initialized = await initializeLandmarker();
    if (!initialized) {
      console.error('Visual metrics: Failed to initialize landmarker');
      return;
    }

    setIsProcessing(true);

    // Create processing loop
    const processLoop = () => {
      if (!visualConsented) return;

      const startTime = performance.now();
      processFrame();
      const processingTime = performance.now() - startTime;

      // Detect if processing is too slow (device can't keep up)
      if (processingTime > 500) {
        console.warn('Visual metrics: Processing too slow, disabling');
        setLowPerformance(true);
        stopProcessing();
        return;
      }

      requestAnimationFrame(processLoop);
    };

    requestAnimationFrame(processLoop);
  }, [visualConsented, initializeLandmarker, processFrame]);

  /**
   * Stop processing
   */
  const stopProcessing = useCallback(() => {
    processingRef.current = false;
    landmarkerRef.current = null;
    setIsProcessing(false);
    frameResultsRef.current = [];
    console.log('Visual metrics: Processing stopped');
  }, []);

  /**
   * Get metrics for a completed segment
   */
  const getSegmentMetrics = useCallback((segmentId: string): VisualMetricsOutput | null => {
    const frames = segmentResultsRef.current.get(segmentId);
    if (!frames || frames.length < 5) {
      return null;
    }

    const highConfidenceFrames = frames.filter(f => f.confidence >= MIN_CONFIDENCE);
    if (highConfidenceFrames.length / frames.length < MIN_USABLE_RATIO) {
      return {
        eyeContactPercentage: null,
        blinkRate: null,
        blinkRateContext: null,
        smileFrequency: null,
        engagementScore: null,
        confidenceRatio: highConfidenceFrames.length / frames.length,
        usable: false,
        lastUpdated: null,
      };
    }

    const usableFrames = highConfidenceFrames;
    const eyeContactFrames = usableFrames.filter(f => f.gazeOnCamera).length;
    const eyeContactPercentage = (eyeContactFrames / usableFrames.length) * 100;

    const blinkCount = usableFrames.filter(f => f.blinkDetected).length;
    const durationMinutes = frames.length / (SAMPLE_RATE_FPS * 60);
    const blinkRate = blinkCount / durationMinutes;

    let blinkRateContext: string | null = null;
    if (blinkRate > MAX_BLINKS_PER_MINUTE) {
      blinkRateContext = 'Elevated';
    } else if (blinkRate < MIN_BLINKS_PER_MINUTE) {
      blinkRateContext = 'Suppressed';
    }

    const smileFrames = usableFrames.filter(f => f.smileDetected).length;
    const smileFrequency = (smileFrames / usableFrames.length) * 100;

    const engagementScore = computeEngagementScore(eyeContactPercentage, blinkRate, smileFrequency);

    return {
      eyeContactPercentage,
      blinkRate: Math.round(blinkRate),
      blinkRateContext,
      smileFrequency,
      engagementScore,
      confidenceRatio: highConfidenceFrames.length / frames.length,
      usable: true,
      lastUpdated: new Date().toISOString(),
    };
  }, []);

  /**
   * Update metrics store periodically
   */
  useEffect(() => {
    if (!isProcessing || !visualConsented) return;

    const interval = setInterval(() => {
      const metrics = aggregateMetrics();
      if (metrics.usable) {
        setVisual({
          eyeContactPercentage: metrics.eyeContactPercentage,
          blinkRate: metrics.blinkRate,
          blinkRateContext: metrics.blinkRateContext,
          smileFrequency: metrics.smileFrequency,
          engagementScore: metrics.engagementScore,
          lastUpdated: metrics.lastUpdated,
        });
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isProcessing, visualConsented, aggregateMetrics, setVisual]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      stopProcessing();
    };
  }, [stopProcessing]);

  /**
   * Consent not granted - return disabled state
   */
  useEffect(() => {
    if (!visualConsented && isProcessing) {
      stopProcessing();
    }
  }, [visualConsented, isProcessing, stopProcessing]);

  return {
    startProcessing,
    stopProcessing,
    getSegmentMetrics,
    aggregateMetrics,
    isProcessing,
    lowPerformance,
    noVideoSignal,
    consentGranted: visualConsented,
  };
}
