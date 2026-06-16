import Link from 'next/link';
import { LeaderboardTable } from '@/components/LeaderboardTable';

const pillars = [
  {
    title: 'Operational Excellence',
    body: 'Terraform-managed serverless stack with health checks and short log retention.',
  },
  {
    title: 'Security',
    body: 'PBKDF2 password hashing, JWT sessions, encrypted DynamoDB, and CORS-locked API.',
  },
  {
    title: 'Reliability',
    body: 'Stateless Lambda + DynamoDB on-demand scales with traffic spikes automatically.',
  },
  {
    title: 'Performance Efficiency',
    body: 'ARM Lambda, pay-per-request database, and static UI on v0 edge hosting.',
  },
  {
    title: 'Cost Optimization',
    body: 'Zero-stack profile targets ~$8/mo AWS by skipping CloudFront, SQS, and workers.',
  },
  {
    title: 'Sustainability',
    body: 'Serverless scale-to-zero reduces idle compute versus always-on VMs.',
  },
];

const scalePath = [
  'Prelaunch: static Next.js UI on v0',
  '10–100 users: single-region API Gateway + Lambda',
  '1K users: DynamoDB GSI leaderboard reads',
  '10K users: API throttling + edge-cached assets',
  '100K users: split auth/score services + cache hot reads',
  '1M users: DynamoDB partitions + multi-region API',
];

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

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pillars.map((pillar) => (
          <article key={pillar.title} className="card p-5">
            <h3 className="font-semibold text-amber-300">{pillar.title}</h3>
            <p className="mt-2 text-sm text-slate-300">{pillar.body}</p>
          </article>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-semibold">Scale path (Neo-Kim → this build)</h2>
        <ol className="mt-4 grid gap-2 text-sm text-slate-300 md:grid-cols-2">
          {scalePath.map((step) => (
            <li key={step} className="rounded-lg bg-white/5 px-3 py-2">
              {step}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
