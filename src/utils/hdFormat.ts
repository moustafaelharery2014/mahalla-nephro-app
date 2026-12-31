import { HdAccessSide, HdSession } from '../types';

function formatNum(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return String(rounded);
}

export function formatAccessSideShort(side?: HdAccessSide | ''): string {
  if (side === 'Right') return 'Rt';
  if (side === 'Left') return 'Lt';
  return '';
}

export function formatHdVascularAccess(session: HdSession): string {
  if (!session.vascularAccessType) return '';
  const side = formatAccessSideShort(session.vascularAccessSide);
  return side ? `${side} ${session.vascularAccessType}` : session.vascularAccessType;
}

export function formatHdAnticoagulation(session: HdSession): string {
  if (!session.anticoagulation) return '';
  return session.anticoagulationNote?.trim()
    ? `${session.anticoagulation} (${session.anticoagulationNote.trim()})`
    : session.anticoagulation;
}

/**
 * Computes a clean clinical duration & UF breakdown string for structured HD sessions,
 * while gracefully falling back to legacy duration/uf strings for older documents.
 */
export function formatHdDurationAndUf(session: HdSession): {
  durationSummary: string;
  ufSummary: string;
  compactSummary: string;
} {
  const hasStructuredDuration =
    typeof session.totalDurationHrs === 'number' && Number.isFinite(session.totalDurationHrs);
  const hasStructuredUf =
    typeof session.totalUfLiters === 'number' && Number.isFinite(session.totalUfLiters);

  if (!hasStructuredDuration && !hasStructuredUf) {
    // Legacy record fallback
    const dur = session.duration?.trim() || '';
    const uf = session.uf?.trim() || '';
    const parts = [dur, uf ? `UF: ${uf}` : ''].filter(Boolean);
    return {
      durationSummary: dur || '—',
      ufSummary: uf || '—',
      compactSummary: parts.join(' • ')
    };
  }

  const totalDur = hasStructuredDuration ? session.totalDurationHrs! : null;
  const totalUf = hasStructuredUf ? session.totalUfLiters! : null;
  const isoIncluded = !!session.isoUfIncluded;
  const isoDur =
    isoIncluded &&
    typeof session.isoUfDurationHrs === 'number' &&
    Number.isFinite(session.isoUfDurationHrs)
      ? session.isoUfDurationHrs
      : null;
  const isoUf =
    isoIncluded &&
    typeof session.isoUfLiters === 'number' &&
    Number.isFinite(session.isoUfLiters)
      ? session.isoUfLiters
      : null;

  let durationSummary = totalDur !== null ? `${formatNum(totalDur)}h` : session.duration || '—';
  const ufSummary = totalUf !== null ? `${formatNum(totalUf)}L` : session.uf || '—';

  if (isoIncluded && totalDur !== null && isoDur !== null && isoDur > 0) {
    const regDur = Math.max(0, Math.round((totalDur - isoDur) * 100) / 100);
    const regUf =
      totalUf !== null && isoUf !== null
        ? Math.max(0, Math.round((totalUf - isoUf) * 100) / 100)
        : null;

    if (regDur === 0) {
      durationSummary = `${formatNum(totalDur)}h (Pure Iso-UF)`;
    } else {
      const isoPart =
        isoUf !== null ? `${formatNum(isoDur)}h Iso-UF ${formatNum(isoUf)}L` : `${formatNum(isoDur)}h Iso-UF`;
      const hdPart =
        regUf !== null ? `${formatNum(regDur)}h HD ${formatNum(regUf)}L` : `${formatNum(regDur)}h HD`;
      durationSummary = `${formatNum(totalDur)}h (${isoPart} + ${hdPart})`;
    }
  } else if (totalDur !== null) {
    durationSummary = `${formatNum(totalDur)}h HD`;
  }

  const compactParts: string[] = [];
  if (durationSummary && durationSummary !== '—') compactParts.push(durationSummary);
  if (totalUf !== null) compactParts.push(`Total UF: ${formatNum(totalUf)}L`);
  else if (session.uf?.trim()) compactParts.push(`UF: ${session.uf.trim()}`);

  const access = formatHdVascularAccess(session);
  if (access) compactParts.push(access);

  const anticoag = formatHdAnticoagulation(session);
  if (anticoag) compactParts.push(anticoag);

  return {
    durationSummary,
    ufSummary,
    compactSummary: compactParts.join(' • ')
  };
}
