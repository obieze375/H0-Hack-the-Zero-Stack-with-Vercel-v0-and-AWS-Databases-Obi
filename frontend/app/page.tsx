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
            Flappy Bird with a global leaderboard on AWS + v0
          </h1>
          <p className="text-lg text-slate-300">
            Play the classic canvas game, create an account, and climb the worldwide
            rankings. The architecture follows Neo-Kim&apos;s scaling ladder and the
            AWS Well-Architected Framework—while staying near $100/year on AWS and
            $30/year on v0.
          </p>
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
