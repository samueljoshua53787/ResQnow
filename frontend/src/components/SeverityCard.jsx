import React from 'react';
import { BrainCircuit, AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import styles from './SeverityCard.module.css';

const SEVERITY_COLORS = {
  Minor: { main: '#00E676', bg: 'rgba(0, 230, 118, 0.12)', border: 'rgba(0, 230, 118, 0.4)' },
  Moderate: { main: '#FFD600', bg: 'rgba(255, 214, 0, 0.12)', border: 'rgba(255, 214, 0, 0.45)' },
  Severe: { main: '#FF1744', bg: 'rgba(255, 23, 68, 0.14)', border: 'rgba(255, 23, 68, 0.5)' }
};

/**
 * Displays the output of the single AI Accident Severity Classification Agent.
 * Supports both full dashboard view and compact inline view (ambulance/hospital cards).
 */
export const SeverityCard = ({ assessment, compact = false }) => {
  if (!assessment || !assessment.severity) return null;

  const palette = SEVERITY_COLORS[assessment.severity] || SEVERITY_COLORS.Moderate;
  const probabilities = assessment.probabilities || {};
  const isFallback = Boolean(assessment.isFallback || assessment.modelSource === 'rule_fallback');

  if (compact) {
    return (
      <div
        className={styles.compactBox}
        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
      >
        <div className={styles.compactHeader}>
          <span className={styles.compactLabel} style={{ color: palette.main }}>
            <BrainCircuit size={14} /> AI Severity: <strong>{assessment.severity.toUpperCase()}</strong>
          </span>
          <span className={styles.compactConfidence}>
            {assessment.confidence}% conf · Priority {assessment.priorityLevel || 'MEDIUM'}
          </span>
        </div>
        <p className={styles.compactExplanation}>{assessment.explanation}</p>
        <div className={styles.compactMeta}>
          {isFallback ? 'Rule-Based Fallback Active' : 'Synthetic Demo ML Model'} — Advisory only (human clinical decision required)
        </div>
      </div>
    );
  }

  return (
    <div
      className={styles.card}
      style={{ borderColor: palette.border }}
    >
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <BrainCircuit size={20} color="var(--accent-orange)" />
          <span>AI Accident Severity Classification Agent</span>
        </div>
        <span className={isFallback ? styles.fallbackBadge : styles.modelBadge}>
          {isFallback ? <AlertTriangle size={12} /> : <Info size={12} />}
          {isFallback ? 'Safe Rule Fallback' : 'ML Demo Model (Synthetic Data)'}
        </span>
      </div>

      <div className={styles.mainRow}>
        <div
          className={styles.severityPill}
          style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.main }}
        >
          <ShieldAlert size={18} />
          <span>{assessment.severity.toUpperCase()}</span>
        </div>

        <div className={styles.metricGroup}>
          <div className={styles.metricItem}>
            <span className={styles.metricLabel}>Confidence</span>
            <span className={styles.metricValue} style={{ color: palette.main }}>
              {assessment.confidence}%
            </span>
          </div>
          <div className={styles.metricItem}>
            <span className={styles.metricLabel}>Dispatch Priority</span>
            <span className={styles.metricValue}>
              {assessment.priorityLevel || 'MEDIUM'}
            </span>
          </div>
        </div>
      </div>

      <p className={styles.explanation}>{assessment.explanation}</p>

      {/* Class Probability Breakdown */}
      <div className={styles.probList}>
        {['Minor', 'Moderate', 'Severe'].map((label) => {
          const pct = Math.round((probabilities[label] || 0) * 1000) / 10;
          const barColor = SEVERITY_COLORS[label].main;
          return (
            <div key={label} className={styles.probRow}>
              <span className={styles.probLabel}>{label}</span>
              <div className={styles.probTrack}>
                <div
                  className={styles.probFill}
                  style={{ width: `${Math.min(100, pct)}%`, backgroundColor: barColor }}
                />
              </div>
              <span className={styles.probPct}>{pct.toFixed(1)}%</span>
            </div>
          );
        })}
      </div>

      <div className={styles.disclaimer}>
        Note: {assessment.disclaimer || 'Advisory demonstration model trained on synthetic data. Does not make independent medical decisions.'}
      </div>
    </div>
  );
};
