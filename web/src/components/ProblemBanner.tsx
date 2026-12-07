import type { ProblemDetails } from '../types/canteen';

interface ProblemBannerProps {
  problem: ProblemDetails | null;
  onDismiss?: () => void;
}

export function ProblemBanner({ problem, onDismiss }: ProblemBannerProps) {
  if (!problem) return null;

  return (
    <div className="problem-banner" role="alert">
      <div className="problem-banner-head">
        <div>
          <span className="status-chip status-err mono">{problem.status}</span>
          <strong>{problem.title}</strong>
          <span className="muted mono">application/problem+json</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
          >
            Tutup
          </button>
        )}
      </div>
      <p className="problem-detail">{problem.detail}</p>
      <div className="problem-meta mono">
        <span>type: {problem.type}</span>
        <span>instance: {problem.instance}</span>
      </div>
    </div>
  );
}
