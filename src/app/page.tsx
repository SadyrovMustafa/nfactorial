import { MinesweeperGame } from "@/components/MinesweeperGame";

export default function Home() {
  return (
    <div className="min-h-full flex-1 bg-gradient-to-b from-zinc-100 to-zinc-200 dark:from-zinc-950 dark:to-zinc-900">
      <MinesweeperGame />
    </div>
  );
}
