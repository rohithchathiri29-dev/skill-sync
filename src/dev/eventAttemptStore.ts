export const MAX_REGISTRATION_ATTEMPTS = 3;

const EVENT_ATTEMPTS_STORAGE_KEY = 'skillsync_event_registration_attempts_v1';

type AttemptsMap = Record<string, number>;

function makeKey(eventId: number, userEmail: string): string {
  return `${eventId}::${userEmail.trim().toLowerCase()}`;
}

function readAttemptsMap(): AttemptsMap {
  try {
    const raw = window.localStorage.getItem(EVENT_ATTEMPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AttemptsMap) : {};
  } catch {
    return {};
  }
}

function writeAttemptsMap(map: AttemptsMap): void {
  try {
    window.localStorage.setItem(EVENT_ATTEMPTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

export function getEventAttemptCount(
  eventId: number,
  userEmail: string,
  isCurrentlyRegistered = false
): number {
  const map = readAttemptsMap();
  const stored = map[makeKey(eventId, userEmail)] ?? 0;
  const effective = isCurrentlyRegistered ? Math.max(1, stored) : stored;
  return Math.min(MAX_REGISTRATION_ATTEMPTS, Math.max(0, effective));
}

export function getRemainingRegistrationAttempts(
  eventId: number,
  userEmail: string,
  isCurrentlyRegistered = false
): number {
  const used = getEventAttemptCount(eventId, userEmail, isCurrentlyRegistered);
  return Math.max(0, MAX_REGISTRATION_ATTEMPTS - used);
}

export function hasReachedRegistrationLimit(
  eventId: number,
  userEmail: string,
  isCurrentlyRegistered = false
): boolean {
  if (isCurrentlyRegistered) return false;
  return getEventAttemptCount(eventId, userEmail, false) >= MAX_REGISTRATION_ATTEMPTS;
}

/**
 * Increments the registration attempt counter for a specific (eventId, userEmail)
 * when a fresh registration is created.
 */
export function recordRegistrationAttempt(eventId: number, userEmail: string): number {
  const map = readAttemptsMap();
  const key = makeKey(eventId, userEmail);
  const next = Math.min(MAX_REGISTRATION_ATTEMPTS, (map[key] ?? 0) + 1);
  map[key] = next;
  writeAttemptsMap(map);
  return next;
}

/**
 * Ensures at least 1 attempt is persisted if the user registered prior to attempt
 * tracking being enabled and is now deregistering.
 */
export function ensureMinimumAttemptOnDeregister(eventId: number, userEmail: string): number {
  const map = readAttemptsMap();
  const key = makeKey(eventId, userEmail);
  const current = map[key] ?? 0;
  if (current < 1) {
    map[key] = 1;
    writeAttemptsMap(map);
    return 1;
  }
  return Math.min(MAX_REGISTRATION_ATTEMPTS, current);
}
