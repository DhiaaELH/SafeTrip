import { colors } from './theme';

// Status badge for a trip in the history list / detail.
export function tripBadge(tr, t) {
  if (tr.status === 'EN_COURS') return { text: t.tripStatus.EN_COURS, color: colors.blue };
  if (tr.n_alerts > 0) return { text: t.alertsN(tr.n_alerts), color: colors.red };
  if (tr.n_anomalies > 0) return { text: t.anomaliesN(tr.n_anomalies), color: colors.orange };
  return { text: t.endReason[tr.end_reason] || t.tripStatus[tr.status], color: colors.green };
}
