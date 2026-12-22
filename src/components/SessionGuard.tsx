"use client";

import { useEffect } from "react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

// Sign the user out after this long with no mouse/keyboard/touch activity.
const IDLE_LIMIT_MS = 30 * 60 * 1000;
// Sign the user out if the site was closed (no tab open) for longer than this.
const ABSENCE_LIMIT_MS = 60 * 1000;
// A sign-in that just happened (e.g. clicking an email confirmation/reset link) is never treated as "absent".
const FRESH_SIGNIN_MS = 30 * 1000;
// How long a started-but-unfinished OAuth redirect may take.
const OAUTH_PENDING_KEY = "sealit:oauth-pending";
const OAUTH_PENDING_MS = 10 * 60 * 1000;

const HEARTBEAT_KEY = "sealit:heartbeat";
const ACTIVITY_KEY = "sealit:last-activity";
const HEARTBEAT_EVERY_MS = 5 * 1000;
const IDLE_CHECK_EVERY_MS = 30 * 1000;

function readNumber(key: string): number | null {
  try {
    const v = window.localStorage.getItem(key);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

function writeNumber(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // storage unavailable — guard degrades to a no-op
  }
}

/**
 * Ends the session when the user has been away: either idle for a long time, or
 * the site was closed and reopened later. Shared across tabs via localStorage.
 */
export function SessionGuard() {
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    let stopped = false;

    async function endSession() {
      if (stopped) return;
      stopped = true;
      await supabase!.auth.signOut();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }

    async function hasSession() {
      const { data } = await supabase!.auth.getSession();
      return data.session;
    }

    // 1) On load: was the site closed for too long?
    (async () => {
      const session = await hasSession();
      const now = Date.now();
      if (session) {
        const lastBeat = readNumber(HEARTBEAT_KEY);
        const lastActive = readNumber(ACTIVITY_KEY);
        const signedInAt = session.user.last_sign_in_at
          ? new Date(session.user.last_sign_in_at).getTime()
          : 0;
        const oauthStartedAt = readNumber(OAUTH_PENDING_KEY);
        const returningFromOAuth =
          oauthStartedAt !== null && now - oauthStartedAt < OAUTH_PENDING_MS;
        try {
          window.localStorage.removeItem(OAUTH_PENDING_KEY);
        } catch {
          // ignore
        }
        const freshSignIn = returningFromOAuth || now - signedInAt < FRESH_SIGNIN_MS;
        const absent = lastBeat !== null && now - lastBeat > ABSENCE_LIMIT_MS;
        const idle = lastActive !== null && now - lastActive > IDLE_LIMIT_MS;
        if (!freshSignIn && (absent || idle)) {
          await endSession();
          return;
        }
      }
      writeNumber(HEARTBEAT_KEY, now);
      writeNumber(ACTIVITY_KEY, now);
    })();

    // 2) While open: keep the heartbeat alive and track activity.
    const heartbeat = window.setInterval(() => {
      if (!stopped) writeNumber(HEARTBEAT_KEY, Date.now());
    }, HEARTBEAT_EVERY_MS);

    let lastWrite = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite > 5000) {
        lastWrite = now;
        writeNumber(ACTIVITY_KEY, now);
      }
    };
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));

    // 3) Idle check (also on return to the tab, since timers are throttled in the background).
    async function checkIdle() {
      const lastActive = readNumber(ACTIVITY_KEY);
      if (lastActive !== null && Date.now() - lastActive > IDLE_LIMIT_MS && (await hasSession())) {
        await endSession();
      }
    }
    const idleTimer = window.setInterval(checkIdle, IDLE_CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") checkIdle();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      window.clearInterval(heartbeat);
      window.clearInterval(idleTimer);
      events.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
