import { useCallback, useEffect, useRef, useState } from 'react';
import type { LinguisticMetrics, StarScore } from '../types';
import { useMetricsStore } from '../stores/metricsStore';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const POLL_INTERVAL = 3000; // 3 seconds

interface MetricsUpdate {
  speech_rate_wpm: number | null;
  filler_word_count: number;
  filler_word_rate: number | null;
  sentiment_score: number | null;
  sentiment_label: string | null;
  lexical_diversity: number | null;
  logical_coherence: number | null;
  specificity_index: number | null;
  hedging_count: number;
  assertive_count: number;
  hedging_assertive_ratio: number | null;
  is_answer: boolean;
  is_scorable: boolean;
  is_stale: boolean;
  segment_id: string;
  grammar_score: number | null;
  on_topic_ratio: number | null;
  jargon_score: number | null;
  storytelling_score: number | null;
  is_narrative: boolean;
  star_situation: boolean;
  star_task: boolean;
  star_action: boolean;
  star_result: boolean;
  star_percentage: number | null;
  domain_depth_score: number | null;
  ownership_score: number | null;
  follow_through_score: number | null;
  star_result_quantified: boolean;
  problem_solving_structure: number | null;
  is_probing: boolean | null;
  duration_ms: number | null;
  word_count: number | null;
  elaboration_depth_score: number | null;
  collaborative_framing_score: number | null;
}

interface LinguisticMetricsState {
  metrics: LinguisticMetrics;
  isLive: boolean;
  lastSegmentId: string | null;
  startPolling: (sessionId: string) => void;
  stopPolling: () => void;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function useLinguisticMetrics(): LinguisticMetricsState {
  const [metrics, setMetrics] = useState<LinguisticMetrics>({
    starScores: [],
    lexicalDiversity: null,
    lexicalDiversityLabel: null,
    logicalCoherence: null,
    specificityIndex: null,
    hedgingAssertiveRatio: null,
    sentimentTrend: [],
    onTopicRatio: null,
    grammarScore: null,
    jargonScore: null,
    storytellingScore: null,
    domainDepthScore: null,
    ownershipScore: null,
    followThroughScore: null,
    starResultQuantified: null,
    problemSolvingStructure: null,
    elaborationDepthScore: null,
    collaborativeFramingScore: null,
    isProbing: null,
    durationMs: null,
    wordCount: null,
    candidateSegments: [],
    isNarrative: false,
    starCompleteness: null,
    starPercentage: null,
    hasResponse: false,
    lastUpdated: null,
  });

  const [isLive, setIsLive] = useState(false);
  const [lastSegmentId, setLastSegmentId] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionIdRef = useRef<string>('');
  const seenSegmentIds = useRef(new Set<string>());
  const questionCounter = useRef(0);
  const staleRetried = useRef(new Set<string>());
  const domainDepthScores = useRef<number[]>([]);

  const pollMetrics = useCallback(async () => {
    const sid = sessionIdRef.current;
    if (!sid) return;

    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/linguistic_metrics?session_id=eq.${sid}&select=*&order=computed_at.asc`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
        }
      );

      if (!res.ok) return;

      const rows: MetricsUpdate[] = await res.json();
      if (!rows.length) return;

      // Process new rows (unseen segment IDs)
      for (const row of rows) {
        if (seenSegmentIds.current.has(row.segment_id)) continue;
        seenSegmentIds.current.add(row.segment_id);
        setLastSegmentId(row.segment_id);

        // Retry stale metrics once
        if (row.is_stale && !staleRetried.current.has(row.segment_id)) {
          staleRetried.current.add(row.segment_id);
          // Could trigger a recompute here, but skip for now
        }

        // Update vocal store for filler words
        if (row.filler_word_count != null && row.filler_word_rate != null) {
          useMetricsStore.getState().setVocal({
            fillerWordCount: row.filler_word_count,
            fillerWordRate: row.filler_word_rate,
          });
        }

        if (!row.is_answer || !row.is_scorable) continue;

        questionCounter.current++;

        setMetrics((prev) => {
          const newStarScores: StarScore[] = [
            ...prev.starScores,
            {
              questionIndex: questionCounter.current,
              score: row.logical_coherence != null ? Math.round(row.logical_coherence / 10) : 0,
            },
          ];

          const newSentimentTrend = row.sentiment_score != null
            ? [...prev.sentimentTrend, { question: questionCounter.current, score: row.sentiment_score }]
            : prev.sentimentTrend;

          const hedgingPercent = row.hedging_assertive_ratio != null
            ? 100 - row.hedging_assertive_ratio
            : null;
          const assertivePercent = row.hedging_assertive_ratio;

          const divLabel = row.lexical_diversity != null
            ? row.lexical_diversity > 0.7 ? 'Strong vocabulary range'
              : row.lexical_diversity > 0.5 ? 'Moderate vocabulary range'
              : 'Limited vocabulary range'
            : null;

          return {
            starScores: newStarScores,
            lexicalDiversity: row.lexical_diversity,
            lexicalDiversityLabel: divLabel,
            logicalCoherence: row.logical_coherence,
            specificityIndex: row.specificity_index,
            hedgingAssertiveRatio: hedgingPercent != null && assertivePercent != null
              ? { hedging: Math.round(hedgingPercent), assertive: Math.round(assertivePercent) }
              : prev.hedgingAssertiveRatio,
            sentimentTrend: newSentimentTrend,
            onTopicRatio: row.on_topic_ratio ?? prev.onTopicRatio,
            grammarScore: row.grammar_score ?? prev.grammarScore,
            jargonScore: row.jargon_score ?? prev.jargonScore,
            storytellingScore: row.storytelling_score ?? prev.storytellingScore,
            domainDepthScore: row.domain_depth_score ?? prev.domainDepthScore,
            ownershipScore: row.ownership_score ?? prev.ownershipScore,
            followThroughScore: row.follow_through_score ?? prev.followThroughScore,
            starResultQuantified: row.star_result_quantified ?? prev.starResultQuantified,
            problemSolvingStructure: row.problem_solving_structure ?? prev.problemSolvingStructure,
            isNarrative: row.is_narrative ?? prev.isNarrative,
            starCompleteness: {
              situation: row.star_situation,
              task: row.star_task,
              action: row.star_action,
              result: row.star_result,
            },
            starPercentage: row.star_percentage ?? prev.starPercentage,
            elaborationDepthScore: row.elaboration_depth_score ?? prev.elaborationDepthScore,
            collaborativeFramingScore: row.collaborative_framing_score ?? prev.collaborativeFramingScore,
            isProbing: row.is_probing ?? prev.isProbing,
            durationMs: row.duration_ms ?? prev.durationMs,
            wordCount: row.word_count ?? prev.wordCount,
            candidateSegments: prev.candidateSegments?.some(s => s.segmentId === row.segment_id)
              ? prev.candidateSegments
              : [
                  ...(prev.candidateSegments || []),
                  {
                    segmentId: row.segment_id,
                    fillerWordCount: row.filler_word_count,
                    wordCount: row.word_count ?? 0,
                    durationMs: row.duration_ms ?? 0,
                    isProbing: row.is_probing ?? false,
                  }
                ],
            hasResponse: true,
            lastUpdated: nowTime(),
          };
        });

        // Update domain depth in JD Fit store
        if (row.domain_depth_score != null) {
          domainDepthScores.current.push(row.domain_depth_score);
          const avg = domainDepthScores.current.reduce((a, b) => a + b, 0) / domainDepthScores.current.length;
          useMetricsStore.getState().setJDFit({
            domainKnowledgeDepthCurrent: row.domain_depth_score,
            domainKnowledgeDepthAverage: Math.round(avg),
          });
        }
      }
    } catch {
      // Silently fail, will retry next poll
    }
  }, []);

  const startPolling = useCallback((sessionId: string) => {
    sessionIdRef.current = sessionId;
    seenSegmentIds.current = new Set();
    questionCounter.current = 0;
    staleRetried.current = new Set();
    setIsLive(true);

    // Initial fetch
    pollMetrics();

    pollRef.current = setInterval(pollMetrics, POLL_INTERVAL);
  }, [pollMetrics]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setIsLive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, []);

  return {
    metrics,
    isLive,
    lastSegmentId,
    startPolling,
    stopPolling,
  };
}

