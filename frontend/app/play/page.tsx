import { FlappyBirdGame } from '@/components/FlappyBirdGame';

export default function PlayPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Play Flappy Bird</h1>
        <p className="text-slate-300">
          Tap or press spacebar to flap. Sign in to publish scores to the global board.
        </p>
      </div>
      <FlappyBirdGame />
    </div>
  );
}
