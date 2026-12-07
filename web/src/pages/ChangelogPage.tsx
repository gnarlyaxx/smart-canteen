import { CHANGELOG_RELEASES } from '../data/changelog';

export function ChangelogPage() {
  return (
    <section className="panel changelog-panel">
      <div className="panel-header">
        <div>
          <h2>Riwayat Perubahan (Changelog)</h2>
          <p className="muted">
            Sinkron dengan <code className="mono">CHANGELOG.md</code> mengikuti Semantic
            Versioning.
          </p>
        </div>
      </div>

      <div className="changelog-timeline">
        {CHANGELOG_RELEASES.map((release) => (
          <article key={release.version} className="changelog-entry">
            <div className="changelog-head">
              <span className="version-badge mono">{release.version}</span>
              <time className="muted mono">{release.date}</time>
            </div>
            <p className="changelog-summary">{release.summary}</p>

            {release.sections.Added && (
              <div className="changelog-group">
                <h3>Added</h3>
                <ul>
                  {release.sections.Added.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}

            {release.sections.Changed && (
              <div className="changelog-group">
                <h3>Changed</h3>
                <ul>
                  {release.sections.Changed.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}

            {release.sections.Fixed && (
              <div className="changelog-group">
                <h3>Fixed</h3>
                <ul>
                  {release.sections.Fixed.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
