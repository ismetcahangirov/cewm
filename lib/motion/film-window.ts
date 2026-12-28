const strideSpeed = 45;
const keepShare = 0.5;
const leadSeconds = 0.08;

export type FilmWindowOptions = {
  position: number;
  velocity: number;
  direction: number;
  count: number;
  capacity: number;
  previousStride?: number;
  held?: (index: number) => boolean;
};

export type FilmWindow = { order: number[]; stride: number };

function strideAt(speed: number) {
  if (speed >= 4 * strideSpeed) return 4;
  return speed >= 2 * strideSpeed ? 2 : 1;
}

export function filmStride(velocity: number, previous = 1) {
  const speed = Math.abs(velocity);
  return Math.min(Math.max(previous, strideAt(speed)), strideAt(speed / keepShare));
}

export function filmWindow({
  position,
  velocity,
  direction,
  count,
  capacity,
  previousStride = 1,
  held = () => false,
}: FilmWindowOptions): FilmWindow {
  const stride = filmStride(velocity, previousStride);
  const forward = direction >= 0 ? 1 : -1;
  const speed = Math.abs(velocity);
  const fast = stride > 1;
  const base = Math.min(Math.max(Math.round(position), 0), count - 1);
  const room = forward > 0 ? count - 1 - base : base;
  const reach = Math.max(room, 1);
  let lead = fast ? Math.min(Math.max(1, Math.round(speed * leadSeconds)), reach) : 1;
  while (lead < reach && (base + forward * lead) % stride !== 0) lead += 1;
  const behindShare = speed >= 1 ? 0.2 : 0.35;
  const behindCount = fast ? 2 : Math.max(2, Math.round(capacity * behindShare));
  const inside = (index: number) => index >= 0 && index < count;

  const ahead: number[] = [];
  for (
    let offset = lead;
    inside(base + forward * offset) && ahead.length < capacity;
    offset += stride
  ) {
    ahead.push(base + forward * offset);
  }
  const behind: number[] = [];
  for (let offset = 1; offset <= behindCount && inside(base - forward * offset); offset += 1) {
    const passed = base - forward * offset;
    if (speed < 1 || held(passed)) behind.push(passed);
  }

  let first = 0;
  while (fast && !held(base) && first < room && (base + forward * first) % stride !== 0) first += 1;
  const order = [base + forward * first];
  for (let offset = 1; offset < lead && order.length < capacity; offset += 1) {
    const passing = base + forward * offset;
    if (inside(passing) && held(passing)) order.push(passing);
  }
  let a = 0;
  let b = 0;
  while (order.length < capacity && (a < ahead.length || b < behind.length)) {
    const run = fast ? capacity : 2;
    for (let take = 0; take < run && a < ahead.length && order.length < capacity; take += 1) {
      order.push(ahead[a++]!);
    }
    if (b < behind.length && order.length < capacity) order.push(behind[b++]!);
  }
  return { order: [...new Set(order)], stride };
}

export function nearestFrame(
  available: Iterable<number>,
  position: number,
  drawn: number | null,
): number | null {
  const target = Math.round(position);
  let best: number | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const index of available) {
    const distance = Math.abs(index - target);
    const closerToDrawn =
      drawn !== null && best !== null && Math.abs(index - drawn) < Math.abs(best - drawn);
    if (distance < bestDistance || (distance === bestDistance && closerToDrawn)) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}

export function downloadedPlan(
  order: number[],
  downloaded: (index: number) => boolean,
  position: number,
  reach = 8,
): number[] {
  const result: number[] = [];
  const seen = new Set<number>();
  const take = (index: number) => {
    if (seen.has(index)) return;
    seen.add(index);
    result.push(index);
  };
  for (const index of order) {
    if (downloaded(index)) {
      take(index);
      continue;
    }
    const toward = position < index ? -1 : 1;
    for (let distance = 1; distance <= reach; distance += 1) {
      if (downloaded(index + toward * distance)) {
        take(index + toward * distance);
        break;
      }
      if (downloaded(index - toward * distance)) {
        take(index - toward * distance);
        break;
      }
    }
  }
  return result;
}
