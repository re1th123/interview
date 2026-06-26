"""
Audio Processing Service for Interview Assistant - Phase 4

This service performs all audio analysis locally using librosa.
ZERO paid API calls, ZERO usage-based billing, NO rate limits beyond server CPU.
All processing happens on your own backend infrastructure.

The only "cost" is server CPU time for local signal processing.
There is no per-request, per-minute, or per-session fee structure.
"""

import asyncio
import json
import time
import numpy as np
import librosa
import soundfile as sf
from pathlib import Path
from typing import Optional
from dataclasses import dataclass, asdict
from collections import deque
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
SAMPLE_RATE = 16000
ANALYSIS_WINDOW_SECONDS = 3.0
MIN_AUDIO_SECONDS_FOR_ANALYSIS = 2.0
BASELINE_CALIBRATION_ANSWERS = 2
MAX_QUEUE_SIZE = 50  # Drop oldest if behind

# Generic population thresholds for fallback (when self-baseline not established)
GENERIC_JITTER_THRESHOLD_LOW = 0.005
GENERIC_JITTER_THRESHOLD_HIGH = 0.02
GENERIC_SHIMMER_THRESHOLD_LOW = 0.02
GENERIC_SHIMMER_THRESHOLD_HIGH = 0.08
GENERIC_PITCH_VARIANCE_THRESHOLD_LOW = 500
GENERIC_PITCH_VARIANCE_THRESHOLD_HIGH = 2000

# Formula configuration for enthusiasm score
ENTHUSIASM_CONFIG = {
    "energy_weight": 0.5,
    "pitch_weight": 0.5
}


@dataclass
class VocalMetrics:
    """Vocal metrics computed from audio analysis."""
    session_id: str
    segment_id: str
    answer_number: int

    # Pitch features
    pitch_mean: Optional[float] = None  # Hz
    pitch_variance: Optional[float] = None
    pitch_std: Optional[float] = None

    # Voice quality
    jitter: Optional[float] = None  # Relative Average Perturbation
    shimmer: Optional[float] = None  # Amplitude perturbation

    # Energy/volume
    rms_energy_mean: Optional[float] = None
    rms_energy_std: Optional[float] = None

    # Speech rate (from ASR, not computed here)
    speech_rate_wpm: Optional[float] = None

    # Pause features (from ASR timestamps, computed externally)
    pause_count: Optional[int] = None
    pause_duration_mean: Optional[float] = None  # seconds

    # Response latency (from ASR timestamps, computed externally)
    response_latency: Optional[float] = None  # seconds

    # Derived indicator
    vocal_stress: str = "unknown"  # low, medium, high
    baseline_established: bool = False
    audio_quality_flag: Optional[str] = None
    
    # New Phase 10 metrics
    articulation_clarity: Optional[float] = None
    enthusiasm_score: Optional[float] = None

    # Metadata
    processing_time_ms: Optional[float] = None
    timestamp: Optional[str] = None


class VocalMetricsProcessor:
    """
    Processes audio locally using librosa to extract vocal features.
    All processing is FREE and runs on local CPU.
    """

    def __init__(self):
        # Per-session baseline tracking (in-memory, bounded)
        self.baselines: dict[str, dict] = {}
        # Processing queue with backpressure
        self.queue: deque = deque(maxlen=MAX_QUEUE_SIZE)
        # Processing state
        self._processing = False

    def _extract_pitch(self, y: np.ndarray, sr: int) -> tuple[Optional[float], Optional[float], Optional[float]]:
        """Extract pitch (F0) using librosa.pyin - FREE local processing."""
        try:
            f0, voiced_flags, probs = librosa.pyin(
                y,
                fmin=librosa.note_to_hz('C2'),
                fmax=librosa.note_to_hz('C7'),
                sr=sr,
                fill_na=np.nan
            )

            # Filter out unvoiced frames
            voiced_f0 = f0[voiced_flags] if voiced_flags.any() else np.array([])

            if len(voiced_f0) < 10:
                return None, None, None

            mean_f0 = float(np.nanmean(voiced_f0))
            var_f0 = float(np.nanvar(voiced_f0))
            std_f0 = float(np.nanstd(voiced_f0))

            return mean_f0, var_f0, std_f0
        except Exception as e:
            logger.warning(f"Pitch extraction failed: {e}")
            return None, None, None

    def _compute_jitter(self, f0: np.ndarray) -> Optional[float]:
        """
        Compute jitter (Relative Average Perturbation) from F0 contour.
        Jitter measures cycle-to-cycle pitch variation.
        FREE local computation from librosa F0 output.
        """
        try:
            # Filter out NaNs
            valid_f0 = f0[~np.isnan(f0)]
            if len(valid_f0) < 3:
                return None

            # Relative Average Perturbation
            diffs = np.abs(np.diff(valid_f0))
            avg_f0 = np.mean(valid_f0)

            if avg_f0 == 0:
                return None

            jitter = float(np.mean(diffs) / avg_f0)
            return jitter
        except Exception as e:
            logger.warning(f"Jitter computation failed: {e}")
            return None

    def _compute_shimmer(self, y: np.ndarray, sr: int, frame_length: int = 512) -> Optional[float]:
        """
        Compute shimmer (amplitude variation) from RMS energy.
        FREE local computation using librosa.feature.rms.
        """
        try:
            rms = librosa.feature.rms(y=y, frame_length=frame_length)[0]
            if len(rms) < 3:
                return None

            # Filter out silence frames
            rms_voiced = rms[rms > np.percentile(rms, 20)]
            if len(rms_voiced) < 3:
                return None

            # Amplitude perturbation (relative)
            diffs = np.abs(np.diff(rms_voiced))
            avg_rms = np.mean(rms_voiced)

            if avg_rms == 0:
                return None

            shimmer = float(np.mean(diffs) / avg_rms)
            return shimmer
        except Exception as e:
            logger.warning(f"Shimmer computation failed: {e}")
            return None

    def _check_audio_quality(self, y: np.ndarray, sr: int) -> Optional[str]:
        """
        Basic audio quality check.
        Returns warning message if quality issues detected.
        FREE local analysis.
        """
        try:
            # Check SNR-like metric
            rms = librosa.feature.rms(y=y)[0]
            rms_std = float(np.std(rms))
            rms_mean = float(np.mean(rms))

            # Very low or highly variable energy suggests noise
            if rms_mean < 0.001:
                return "Low audio level - results may be unreliable"

            # Check for excessive clipping
            clipping_ratio = np.sum(np.abs(y) > 0.99) / len(y)
            if clipping_ratio > 0.01:
                return "Audio clipping detected - results may be unreliable"

            # Check for flat signal (no variation)
            if rms_std < 0.0001:
                return "Flat audio signal - results may be unreliable"

            # Check pitch extraction success rate via pyin
            try:
                f0, voiced, _ = librosa.pyin(y, fmin=60, fmax=400, sr=sr, fill_na=np.nan)
                voiced_ratio = np.mean(voiced) if voiced.any() else 0
                if voiced_ratio < 0.3:
                    return "Low voice activity - results may be unreliable"
            except:
                pass

            return None
        except Exception as e:
            logger.warning(f"Audio quality check failed: {e}")
            return None

    def _estimate_self_baseline(self, metrics: VocalMetrics) -> tuple[Optional[float], Optional[float], Optional[float]]:
        """
        Determine if self-baseline is established for this session.
        Returns (jitter_threshold, shimmer_threshold, pitch_variance_threshold) or None for each.
        """
        session_id = metrics.session_id

        if session_id not in self.baselines:
            self.baselines[session_id] = {
                'answers': [],
                'jitter_values': [],
                'shimmer_values': [],
                'pitch_variance_values': [],
            }

        baseline = self.baselines[session_id]

        # Store current values
        if metrics.jitter is not None:
            baseline['jitter_values'].append(metrics.jitter)
        if metrics.shimmer is not None:
            baseline['shimmer_values'].append(metrics.shimmer)
        if metrics.pitch_variance is not None:
            baseline['pitch_variance_values'].append(metrics.pitch_variance)

        baseline['answers'].append(metrics.segment_id)

        # Need at least BASELINE_CALIBRATION_ANSWERS
        if len(baseline['answers']) < BASELINE_CALIBRATION_ANSWERS:
            return None, None, None

        # Compute thresholds from collected values
        jitter_thresh = None
        shimmer_thresh = None
        pitch_var_thresh = None

        if len(baseline['jitter_values']) >= BASELINE_CALIBRATION_ANSWERS:
            j_vals = np.array(baseline['jitter_values'][-BASELINE_CALIBRATION_ANSWERS:])
            jitter_thresh = float(np.mean(j_vals) + np.std(j_vals))

        if len(baseline['shimmer_values']) >= BASELINE_CALIBRATION_ANSWERS:
            s_vals = np.array(baseline['shimmer_values'][-BASELINE_CALIBRATION_ANSWERS:])
            shimmer_thresh = float(np.mean(s_vals) + np.std(s_vals))

        if len(baseline['pitch_variance_values']) >= BASELINE_CALIBRATION_ANSWERS:
            p_vals = np.array(baseline['pitch_variance_values'][-BASELINE_CALIBRATION_ANSWERS:])
            pitch_var_thresh = float(np.mean(p_vals) + np.std(p_vals))

        return jitter_thresh, shimmer_thresh, pitch_var_thresh

    def _compute_stress_label(
        self,
        jitter: Optional[float],
        shimmer: Optional[float],
        pitch_variance: Optional[float],
        baseline: tuple[Optional[float], Optional[float], Optional[float]]
    ) -> tuple[str, bool]:
        """
        Compute vocal stress indicator.
        Uses self-baseline if available, falls back to generic thresholds.
        Returns (stress_label, baseline_established).
        """
        jitter_thresh, shimmer_thresh, pitch_var_thresh = baseline

        baseline_established = (
            jitter_thresh is not None or
            shimmer_thresh is not None or
            pitch_var_thresh is not None
        )

        # Count how many metrics exceed threshold
        stress_count = 0
        total_metrics = 0

        if jitter is not None:
            total_metrics += 1
            thresh = jitter_thresh or GENERIC_JITTER_THRESHOLD_HIGH
            if jitter > thresh:
                stress_count += 1

        if shimmer is not None:
            total_metrics += 1
            thresh = shimmer_thresh or GENERIC_SHIMMER_THRESHOLD_HIGH
            if shimmer > thresh:
                stress_count += 1

        if pitch_variance is not None:
            total_metrics += 1
            thresh = pitch_var_thresh or GENERIC_PITCH_VARIANCE_THRESHOLD_HIGH
            if pitch_variance > thresh:
                stress_count += 1

        if total_metrics == 0:
            return "unknown", False

        # Determine label based on proportion exceeding threshold
        stress_ratio = stress_count / total_metrics

        if stress_ratio >= 0.66:
            label = "high"
        elif stress_ratio >= 0.33:
            label = "medium"
        else:
            label = "low"

        return label, baseline_established

    def process_audio(
        self,
        audio_data: np.ndarray,
        session_id: str,
        segment_id: str,
        answer_number: int,
        speech_rate_wpm: Optional[float] = None,
        pause_count: Optional[int] = None,
        pause_duration_mean: Optional[float] = None,
        response_latency: Optional[float] = None,
    ) -> VocalMetrics:
        """
        Process audio segment and extract vocal metrics.
        All processing is FREE and local using librosa.
        """
        start_time = time.time()

        metrics = VocalMetrics(
            session_id=session_id,
            segment_id=segment_id,
            answer_number=answer_number,
            speech_rate_wpm=speech_rate_wpm,
            pause_count=pause_count,
            pause_duration_mean=pause_duration_mean,
            response_latency=response_latency,
        )

        # Minimum duration check
        duration = len(audio_data) / SAMPLE_RATE
        if duration < MIN_AUDIO_SECONDS_FOR_ANALYSIS:
            metrics.audio_quality_flag = "Insufficient audio for analysis"
            metrics.timestamp = time.strftime("%H:%M:%S")
            return metrics

        # Audio quality check
        quality_flag = self._check_audio_quality(audio_data, SAMPLE_RATE)
        metrics.audio_quality_flag = quality_flag

        # Extract pitch features
        pitch_mean, pitch_var, pitch_std = self._extract_pitch(audio_data, SAMPLE_RATE)
        metrics.pitch_mean = pitch_mean
        metrics.pitch_variance = pitch_var
        metrics.pitch_std = pitch_std

        # Compute jitter from pitch contour
        if pitch_var is not None:
            try:
                f0, voiced, _ = librosa.pyin(
                    audio_data,
                    fmin=librosa.note_to_hz('C2'),
                    fmax=librosa.note_to_hz('C7'),
                    sr=SAMPLE_RATE,
                    fill_na=np.nan
                )
                metrics.jitter = self._compute_jitter(f0)
            except:
                metrics.jitter = None

        # Compute shimmer
        metrics.shimmer = self._compute_shimmer(audio_data, SAMPLE_RATE)

        # Compute RMS energy
        try:
            rms = librosa.feature.rms(y=audio_data)[0]
            metrics.rms_energy_mean = float(np.mean(rms))
            metrics.rms_energy_std = float(np.std(rms))
        except:
            metrics.rms_energy_mean = None
            metrics.rms_energy_std = None

        # Establish/update self-baseline and compute stress
        baseline = self._estimate_self_baseline(metrics)
        stress_label, baseline_est = self._compute_stress_label(
            metrics.jitter,
            metrics.shimmer,
            metrics.pitch_variance,
            baseline
        )
        metrics.vocal_stress = stress_label
        metrics.baseline_established = baseline_est

        # Articulation clarity (Phase 10)
        try:
            contrast = librosa.feature.spectral_contrast(y=audio_data, sr=SAMPLE_RATE)
            # Higher spectral contrast generally correlates with crisper articulation
            metrics.articulation_clarity = float(np.mean(contrast))
        except:
            metrics.articulation_clarity = None

        # Enthusiasm Score (Phase 10)
        e_score = 0
        p_score = 0
        if metrics.rms_energy_std is not None:
            e_score = min(100.0, metrics.rms_energy_std * 2000.0)
        if metrics.pitch_std is not None:
            p_score = min(100.0, metrics.pitch_std * 1.66)
        
        if metrics.rms_energy_std is not None or metrics.pitch_std is not None:
            metrics.enthusiasm_score = (
                ENTHUSIASM_CONFIG["energy_weight"] * e_score + 
                ENTHUSIASM_CONFIG["pitch_weight"] * p_score
            )
        else:
            metrics.enthusiasm_score = None

        # Record processing time
        metrics.processing_time_ms = (time.time() - start_time) * 1000
        metrics.timestamp = time.strftime("%H:%M:%S")

        return metrics

    def process_audio_file(
        self,
        file_path: str,
        session_id: str,
        segment_id: str,
        answer_number: int,
        **kwargs
    ) -> VocalMetrics:
        """Load and process audio from file."""
        y, sr = librosa.load(file_path, sr=SAMPLE_RATE)
        return self.process_audio(y, session_id, segment_id, answer_number, **kwargs)


# FastAPI service
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Vocal Metrics Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

processor = VocalMetricsProcessor()


@app.get("/health")
async def health():
    return {"status": "healthy", "processor": "librosa", "cost": "free_local"}


@app.post("/analyze")
async def analyze_audio(
    audio: UploadFile = File(...),
    session_id: str = Form(...),
    segment_id: str = Form(...),
    answer_number: int = Form(...),
    speech_rate_wpm: Optional[float] = Form(None),
    pause_count: Optional[int] = Form(None),
    pause_duration_mean: Optional[float] = Form(None),
    response_latency: Optional[float] = Form(None),
):
    """
    Analyze audio file and return vocal metrics.
    All processing is FREE and local - no API calls.
    """
    try:
        # Read audio file
        audio_bytes = await audio.read()

        # Load using soundfile, then librosa for processing
        import io
        y, sr = librosa.load(io.BytesIO(audio_bytes), sr=SAMPLE_RATE)

        metrics = processor.process_audio(
            y,
            session_id,
            segment_id,
            answer_number,
            speech_rate_wpm=speech_rate_wpm,
            pause_count=pause_count,
            pause_duration_mean=pause_duration_mean,
            response_latency=response_latency,
        )

        return asdict(metrics)
    except Exception as e:
        logger.error(f"Audio analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/analyze-base64")
async def analyze_base64(request: dict):
    """
    Analyze audio from base64-encoded audio data.
    Used for real-time streaming from the web app.
    """
    try:
        import base64
        import io

        session_id = request.get("session_id")
        segment_id = request.get("segment_id")
        answer_number = request.get("answer_number", 0)
        audio_base64 = request.get("audio_data")
        speech_rate_wpm = request.get("speech_rate_wpm")
        pause_count = request.get("pause_count")
        pause_duration_mean = request.get("pause_duration_mean")
        response_latency = request.get("response_latency")

        if not all([session_id, segment_id, audio_base64]):
            raise HTTPException(status_code=400, detail="Missing required fields")

        # Decode base64
        audio_bytes = base64.b64decode(audio_base64)

        # Load audio
        y, sr = librosa.load(io.BytesIO(audio_bytes), sr=SAMPLE_RATE)

        metrics = processor.process_audio(
            y,
            session_id,
            segment_id,
            answer_number,
            speech_rate_wpm=speech_rate_wpm,
            pause_count=pause_count,
            pause_duration_mean=pause_duration_mean,
            response_latency=response_latency,
        )

        return asdict(metrics)
    except Exception as e:
        logger.error(f"Base64 audio analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
