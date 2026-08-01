import { APP_DESCRIPTION, APP_NAME } from '@repo/shared';

/**
 * Phase 2 landing shell. Marketing + dashboard UI arrive in later phases.
 * Demonstrates cross-package usage of shared contracts (@repo/shared).
 */
export default function Home() {
  return (
    <main className="page">
      <section className="hero">
        <h1>{APP_NAME}</h1>
        <p>{APP_DESCRIPTION}</p>
        <div className="actions">
          <a className="btn btn-primary" href="/sign-up">
            Get started
          </a>
          <a className="btn" href="/sign-in">
            Sign in
          </a>
        </div>
      </section>
    </main>
  );
}
