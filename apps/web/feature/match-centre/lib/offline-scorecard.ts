import { buildScorecard, getMatchResult } from "./scorecard";
import type { BallItem, Scoreboard } from "./types";

const MAX_MATCHES = 12;

// Store a single consistent snapshot. HTTP reads and WS updates can land in either order.
export function snapshotFor(board: Scoreboard, balls: BallItem[], savedAt = Date.now()) {
  if (!board.innings.length || board.status === "upcoming") return;
  if (balls.length !== board.currentSeq - board.cycleStart) return;
  if (
    !balls.every(
      (ball, index) =>
        ball.matchId === board.matchId &&
        ball.cycleStart === board.cycleStart &&
        ball.seq === board.cycleStart + index + 1 &&
        board.innings.some(
          (i) => i.id === ball.inningsId && i.inningsNumber === ball.inningsNumber,
        ),
    )
  )
    return;
  const innings = board.innings.map((row) => {
    const { batting, bowling } = buildScorecard(board, balls, row.inningsNumber);
    return { ...row, batting, bowling };
  });
  return {
    matchId: board.matchId,
    savedAt,
    board,
    balls,
    innings,
    result: getMatchResult(board)?.text,
  };
}

export type SavedScorecard = NonNullable<ReturnType<typeof snapshotFor>>;

export function shouldReplace(previous: SavedScorecard | undefined, next: SavedScorecard) {
  if (!previous) return true;
  const a = previous.board,
    b = next.board;
  if (a.revision !== undefined && b.revision !== undefined) return b.revision > a.revision;
  if (a.currentSeq !== b.currentSeq) return b.currentSeq > a.currentSeq;
  if (a.status === "completed" && b.status !== "completed") return false;
  return JSON.stringify(a) !== JSON.stringify(b);
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("krikbuzz-scorecards", 1);
    request.onupgradeneeded = () => {
      request.result
        .createObjectStore("matches", { keyPath: "matchId" })
        .createIndex("savedAt", "savedAt");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveScorecard(snapshot: SavedScorecard) {
  const db = await openDatabase();
  try {
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction("matches", "readwrite");
      const store = tx.objectStore("matches");
      let time = snapshot.savedAt;
      tx.oncomplete = () => resolve(time);
      tx.onabort = () => reject(tx.error);
      const current = store.get(snapshot.matchId);
      current.onsuccess = () => {
        const previous: SavedScorecard | undefined = current.result;
        if (previous && !shouldReplace(previous, snapshot)) {
          time = previous.savedAt;
          return;
        }
        store.put(snapshot);
        const ordered = store.index("savedAt").openKeyCursor(null, "prev");
        let count = 0;
        ordered.onsuccess = () => {
          const cursor = ordered.result;
          if (!cursor) return;
          if (++count > MAX_MATCHES) store.delete(cursor.primaryKey);
          cursor.continue();
        };
      };
    });
  } finally {
    db.close();
  }
}
