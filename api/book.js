/*
 * POST /api/book  { name, goal, start (ISO), tz }
 * Creates a 30-minute Google Calendar event with a Google Meet link and returns { meetUrl }.
 * Needs these Vercel env vars (see README): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
 * GOOGLE_REFRESH_TOKEN, and optionally GOOGLE_CALENDAR_ID (default "primary").
 * Without them it answers 503 and the site falls back to a prefilled Google Calendar event.
 */
const crypto = require("crypto");
const hits = new Map();

const clean = (value, max) => String(value || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const reply = (res, status, body) => res.status(status).json(body);

async function google(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error("google_error"), { status: response.status, data });
  return data;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return reply(res, 405, { error: "method_not_allowed" });

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || "primary");
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) return reply(res, 503, { error: "not_configured" });

  // Best-effort rate limit: 5 bookings per IP per hour.
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (recent.length >= 5) return reply(res, 429, { error: "rate_limited", message: "Too many requests. Try again later." });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const name = clean(body.name, 60), goal = clean(body.goal, 120);
  const start = new Date(body.start);
  if (!name || !goal || isNaN(start)) return reply(res, 400, { error: "invalid", message: "Check the details and try again." });
  if (start < new Date(now + 5 * 60e3) || start > new Date(now + 60 * 864e5)) return reply(res, 400, { error: "invalid_time", message: "Pick a time within the next 60 days." });
  if (start.getUTCMinutes() % 30 !== 0) return reply(res, 400, { error: "invalid_time", message: "Pick a time on the hour or half hour." });
  const end = new Date(start.getTime() + 30 * 60e3);
  const tz = clean(body.tz, 60) || "UTC";

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: GOOGLE_REFRESH_TOKEN, grant_type: "refresh_token" })
    });
    const { access_token: token } = await tokenResponse.json();
    if (!token) return reply(res, 503, { error: "not_configured" });

    const busy = await google("https://www.googleapis.com/calendar/v3/freeBusy", token, {
      method: "POST",
      body: JSON.stringify({ timeMin: start.toISOString(), timeMax: end.toISOString(), items: [{ id: decodeURIComponent(calendarId) }] })
    });
    const calendars = Object.values(busy.calendars || {});
    if (calendars.some(c => (c.busy || []).length)) return reply(res, 409, { error: "busy" });

    const event = await google(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1`, token, {
      method: "POST",
      body: JSON.stringify({
        summary: `Call with ${name}: ${goal}`,
        description: `Goal: ${goal}\nBooked from the website. Visitor timezone: ${tz}`,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
        conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } }
      })
    });
    const meetUrl = event.hangoutLink || event.conferenceData?.entryPoints?.find(p => p.entryPointType === "video")?.uri;
    if (!meetUrl) return reply(res, 502, { error: "no_meet_link" });
    hits.set(ip, [...recent, now]);
    return reply(res, 200, { meetUrl, start: start.toISOString(), end: end.toISOString() });
  } catch (error) {
    return reply(res, 502, { error: "google_error" });
  }
};
