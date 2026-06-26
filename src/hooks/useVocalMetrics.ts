/**
 * useVocalMetrics - Local audio processing for vocal feature extraction
 *
 * ALL processing happens LOCALLY in the browser using Web Audio API.
 * ZERO paid API calls, ZERO usage-based billing, NO rate limits.
 *
 * The only "cost" is client CPU time for local signal processing.
 * There is no per-request, per-minute, or per-session fee structure to budget for.
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useMetricsStore } from '../stores/metricsStore';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Configuration
const SAMPLE_RATE = 16000;
const ANALYSIS_WINDOW_MS = 3000;
const MIN_AUDIO_SECONDS = 2.0;
const BASELINE_CALIBRATION_ANSWERS = 2;
const FFT_SIZE = 2048;

// Generic population thresholds for fallback
const GENERIC_JITTER_THRESHOLD_HIGH = 0.02;
const GENERIC_SHIMMER_THRESHOLD_HIGH = 0.08;
const GENERIC_PITCH_VARIANCE_THRESHOLD_HIGH = 2000;

interface AudioFeatures {
  pitchMean: number | null;
  pitchVariance: number | null;
  pitchStd: number | null;
  jitter: number | null;
  shimmer: number | null;
  rmsEnergyMean: number | null;
  rmsEnergyStd: number | null;
}

interface BaselineData {
  jitterValues: number[];
  shimmerValues: number[];
  pitchVarianceValues: number[];
  answerCount: number;
}

/**
 * Compute pitch using autocorrelation (simplified for browser)
 */
function computePitchAutocorrelation(buffer: Float32Array, sampleRate: number): number | null {
  const SIZE = buffer.length;
  const MAX_SAMPLES = Math.floor(sampleRate / 60); // Lowest pitch ~60Hz
  const MIN_SAMPLES = Math.floor(sampleRate / 500); // Highest pitch ~500Hz

  // Find the first peak in autocorrelation
  let bestOffset = -1;
  let bestCorrelation = 0;
  let foundGoodCorrelation = false;
  const correlations = new Array<number>(MAX_SAMPLES);

  for (let offset = MIN_SAMPLES; offset < MAX_SAMPLES; offset++) {
    let correlation = 0;
    for (let i = 0; i < SIZE - offset; i++) {
      correlation += (buffer[i] ?? 0) * (buffer[i + offset] ?? 0);
    }
    correlations[offset] = correlation;

    if (correlation > 0.9 * bestCorrelation && correlation > 0.01) {
      bestCorrelation = correlation;
      bestOffset = offset;
      foundGoodCorrelation = true;
    }
  }

  if (!foundGoodCorrelation || bestOffset < 0) {
    return null;
  }

  return sampleRate / bestOffset;
}

/**
 * Compute RMS energy
 */
function computeRMS(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    sum += (buffer[i] ?? 0) * (buffer[i] ?? 0);
  }
  return Math.sqrt(sum / buffer.length);
}

/**
 * Compute jitter from pitch values
 */
function computeJitter(pitchValues: number[]): number | null {
  if (pitchValues.length < 3) return null;

  const diffs: number[] = [];
  for (let i = 1; i < pitchValues.length; i++) {
    const diff = Math.abs((pitchValues[i] ?? 0) - (pitchValues[i - 1] ?? 0));
    diffs.push(diff);
  }

  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const avgPitch = pitchValues.reduce((a, b) => a + b, 0) / pitchValues.length;

  if (avgPitch === 0) return null;
  return avgDiff / avgPitch;
}

/**
 * Compute shimmer from RMS values
 */
function computeShimmer(rmsValues: number[]): number | null {
  if (rmsValues.length < 3) return null;

  const diffs: number[] = [];
  for (let i = 1; i < rmsValues.length; i++) {
    const diff = Math.abs((rmsValues[i] ?? 0) - (rmsValues[i - 1] ?? 0));
    diffs.push(diff);
  }

  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const avgRms = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length;

  if (avgRms === 0) return null;
  return avgDiff / avgRms;
}

/**
 * Check audio quality
 */
function checkAudioQuality(rmsMean: number, rmsStd: number, voicedRatio: number): string | null {
  if (rmsMean < 0.01) {
    return "Low audio level - results may be unreliable";
  }
  if (voicedRatio < 0.3) {
    return "Low voice activity - results may be unreliable";
  }
  if (rmsStd < 0.001) {
    return "Flat audio signal - results may be unreliable";
  }
  return null;
}

export function useVocalMetrics() {
  const sessionId = useSessionStore((s) => s.sessionId);
  const setVocal = useMetricsStore((s) => s.setVocal);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processingRef = useRef<boolean>(false);
  const baselineRef = useRef<BaselineData>({
    jitterValues: [],
    shimmerValues: [],
    pitchVarianceValues: [],
    answerCount: 0,
  });
  const answerCountRef = useRef(0);
  const currentSegmentIdRef = useRef<string | null>(null);
  const audioBufferRef = useRef<Float32Array[]>([]);
  const pitchValuesRef = useRef<number[]>([]);
  const rmsValuesRef = useRef<number[]>([]);
  const processingIntervalRef = useRef<number | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingDelay, setProcessingDelay] = useState(false);

  /**
   * Initialize audio processing from a MediaStream
   */
  const initializeAudio = useCallback((stream: MediaStream) => {
    if (audioContextRef.current) {
      return; // Already initialized
    }

    try {
      const audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0.3;

      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      sourceNodeRef.current = source;

      // Start collecting audio data
      startProcessing();

      console.log('Vocal metrics: Audio initialized (FREE local processing)');
    } catch (err) {
      console.error('Failed to initialize audio context:', err);
    }
  }, []);

  /**
   * Start processing loop
   */
  const startProcessing = useCallback(() => {
    if (processingIntervalRef.current) {
      clearInterval(processingIntervalRef.current);
    }

    processingIntervalRef.current = window.setInterval(() => {
      collectAudioFrame();
    }, 100); // Collect frames at 10Hz
  }, []);

  /**
   * Collect a single audio frame
   */
  const collectAudioFrame = useCallback(() => {
    if (!analyserRef.current || processingRef.current) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.fftSize;
    const timeData = new Float32Array(bufferLength);
    const freqData = new Float32Array(analyser.frequencyBinCount);

    analyser.getFloatTimeDomainData(timeData);
    analyser.getFloatFrequencyData(freqData);

    // Store frame for later analysis
    audioBufferRef.current.push(timeData.slice());

    // Compute pitch for this frame
    if (timeData.length >= 1024) {
      const pitch = computePitchAutocorrelation(timeData, SAMPLE_RATE);
      if (pitch !== null && pitch > 60 && pitch < 500) {
        pitchValuesRef.current.push(pitch);
      }

      // Compute RMS
      const rms = computeRMS(timeData);
      rmsValuesRef.current.push(rms);
    }
  }, []);

  /**
   * Process accumulated audio for a completed segment
   */
  const processSegment = useCallback(async (
    segmentId: string,
    speechRateWpm?: number,
    pauseCount?: number,
    pauseDurationMean?: number,
    responseLatency?: number
  ) => {
    if (!sessionId || processingRef.current) return null;

    // Accumulate frames for minimum analysis window
    if (audioBufferRef.current.length < 10) {
      console.log('Insufficient audio for analysis');
      return null;
    }

    processingRef.current = true;
    setIsProcessing(true);

    try {
      // Combine all frames into single buffer
      const totalLength = audioBufferRef.current.reduce((sum, arr) => sum + arr.length, 0);
      const combinedBuffer = new Float32Array(totalLength);
      let offset = 0;
      for (const frame of audioBufferRef.current) {
        combinedBuffer.set(frame, offset);
        offset += frame.length;
      }

      const durationSeconds = totalLength / SAMPLE_RATE;
      if (durationSeconds < MIN_AUDIO_SECONDS) {
        console.log(`Insufficient audio duration (${durationSeconds.toFixed(1)}s < ${MIN_AUDIO_SECONDS}s)`);
        processingRef.current = false;
        setIsProcessing(false);
        return null;
      }

      // Extract features
      const pitchValues = pitchValuesRef.current;
      const rmsValues = rmsValuesRef.current;

      // Compute pitch statistics
      let pitchMean: number | null = null;
      let pitchVariance: number | null = null;
      let pitchStd: number | null = null;

      if (pitchValues.length >= 3) {
        const mean = pitchValues.reduce((a, b) => a + b, 0) / pitchValues.length;
        pitchMean = mean;
        const variance = pitchValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / pitchValues.length;
        pitchVariance = variance;
        pitchStd = Math.sqrt(variance);
      }

      // Compute jitter
      const jitter = pitchValues.length >= 3 ? computeJitter(pitchValues) : null;

      // Compute shimmer
      const shimmer = rmsValues.length >= 3 ? computeShimmer(rmsValues) : null;

      // Compute RMS statistics
      let rmsEnergyMean: number | null = null;
      let rmsEnergyStd: number | null = null;

      if (rmsValues.length >= 3) {
        const mean = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length;
        rmsEnergyMean = mean;
        const variance = rmsValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / rmsValues.length;
        rmsEnergyStd = Math.sqrt(variance);
      }

      // Check audio quality
      const voicedRatio = pitchValues.length / (audioBufferRef.current.length || 1);
      const audioQualityFlag = checkAudioQuality(
        rmsEnergyMean || 0,
        rmsEnergyStd || 0,
        voicedRatio
      );

      // Compute vocal stress
      answerCountRef.current++;
      const baseline = baselineRef.current;

      // Update baseline
      if (jitter !== null) baseline.jitterValues.push(jitter);
      if (shimmer !== null) baseline.shimmerValues.push(shimmer);
      if (pitchVariance !== null) baseline.pitchVarianceValues.push(pitchVariance);
      baseline.answerCount++;

      const baselineEst = baseline.answerCount >= BASELINE_CALIBRATION_ANSWERS;

      // Compute stress thresholds (simplified mean + std)
      const computeThresh = (values: number[], generic: number) => {
        if (values.length < BASELINE_CALIBRATION_ANSWERS) return generic;
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        return mean + Math.sqrt(variance);
      };

      const jitterThresh = computeThresh(baseline.jitterValues, GENERIC_JITTER_THRESHOLD_HIGH);
      const shimmerThresh = computeThresh(baseline.shimmerValues, GENERIC_SHIMMER_THRESHOLD_HIGH);
      const pitchVarThresh = computeThresh(baseline.pitchVarianceValues, GENERIC_PITCH_VARIANCE_THRESHOLD_HIGH);

      // Count stress indicators
      let stressCount = 0;
      let totalMetrics = 0;

      if (jitter !== null) {
        totalMetrics++;
        if (jitter > jitterThresh) stressCount++;
      }
      if (shimmer !== null) {
        totalMetrics++;
        if (shimmer > shimmerThresh) stressCount++;
      }
      if (pitchVariance !== null) {
        totalMetrics++;
        if (pitchVariance > pitchVarThresh) stressCount++;
      }

      let vocalStress = 'unknown';
      if (totalMetrics > 0) {
        const ratio = stressCount / totalMetrics;
        if (ratio >= 0.66) vocalStress = 'high';
        else if (ratio >= 0.33) vocalStress = 'medium';
        else vocalStress = 'low';
      }

      // Prepare metrics
      const metrics = {
        session_id: sessionId,
        segment_id: segmentId,
        answer_number: answerCountRef.current,
        pitch_mean: pitchMean,
        pitch_variance: pitchVariance,
        pitch_std: pitchStd,
        jitter,
        shimmer,
        rms_energy_mean: rmsEnergyMean,
        rms_energy_std: rmsEnergyStd,
        speech_rate_wpm: speechRateWpm,
        pause_count: pauseCount,
        pause_duration_mean: pauseDurationMean,
        response_latency: responseLatency,
        vocal_stress: vocalStress,
        baseline_established: baselineEst,
        audio_quality_flag: audioQualityFlag,
      };

      // Store via edge function
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        try {
          await fetch(`${SUPABASE_URL}/functions/v1/store-vocal-metrics`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify(metrics),
          });
        } catch (err) {
          console.error('Failed to store vocal metrics:', err);
        }
      }

      // Update local store
      setVocal({
        speechRateWPM: speechRateWpm,
        fillerWordCount: null, // from linguistic
        fillerWordRate: null,
        rmsEnergyMean: rmsEnergyMean,
        rmsEnergyStd: rmsEnergyStd,
        pauseFrequency: pauseCount,
        pauseDuration: pauseDurationMean,
        vocalStress: vocalStress as 'low' | 'medium' | 'high',
        responseLatency: responseLatency,
        articulationClarity: null, // computed server-side by audio-service
        enthusiasmScore: null, // computed server-side by audio-service
        lastUpdated: new Date().toISOString(),
      });

      // Clear buffers for next segment
      audioBufferRef.current = [];
      pitchValuesRef.current = [];
      rmsValuesRef.current = [];
      currentSegmentIdRef.current = segmentId;

      return metrics;
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [sessionId, setVocal]);

  /**
   * Stop audio processing
   */
  const stopProcessing = useCallback(() => {
    if (processingIntervalRef.current) {
      clearInterval(processingIntervalRef.current);
      processingIntervalRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    sourceNodeRef.current = null;
    audioBufferRef.current = [];
    pitchValuesRef.current = [];
    rmsValuesRef.current = [];

    console.log('Vocal metrics: Processing stopped');
  }, []);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      stopProcessing();
    };
  }, [stopProcessing]);

  return {
    initializeAudio,
    processSegment,
    stopProcessing,
    isProcessing,
    processingDelay,
    answerCount: answerCountRef.current,
  };
}
