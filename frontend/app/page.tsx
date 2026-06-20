import Link from 'next/link';
import { LeaderboardTable } from '@/components/LeaderboardTable';

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <p className="inline-flex rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-200">
            H0 Zero Stack Hackathon
          </p>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">
            Flappy Bird Remake
          </h1>
          <div className="flex flex-wrap gap-3">
            <Link href="/play" className="btn-primary">
              Play now
            </Link>
            <Link href="/leaderboard" className="btn-secondary">
              View leaderboard
            </Link>
          </div>
        </div>
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-semibold">Live global top pilots</h2>
          <LeaderboardTable limit={5} />
        </div>
      </section>
    </div>
  );
}
