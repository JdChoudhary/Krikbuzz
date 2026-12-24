import { HomeSkeleton } from "~/feature/home/components/home-states";
export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl p-4">
      <HomeSkeleton />
    </main>
  );
}
