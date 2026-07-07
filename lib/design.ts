/**
 * VoiceLeads AI — Shared dark design constants
 * Use these hardcoded hex values everywhere to guarantee dark theme rendering
 * regardless of CSS cascade / Tailwind v4 specificity issues.
 */
export const C = {
  canvas:    "#111110",
  surface:   "#1C1C1B",
  surface2:  "#252524",
  surface3:  "#2F2F2D",
  surface4:  "#3A3A38",
  border:    "rgba(255,255,255,0.08)",
  border2:   "rgba(255,255,255,0.14)",

  blue:      "#2383E2",
  blueDim:   "rgba(35,131,226,0.15)",
  blueRing:  "rgba(35,131,226,0.30)",

  text:      "#EAEAE8",
  text2:     "#A0A09D",
  text3:     "#6A6A67",
  text4:     "#454542",

  green:     "#4CAF72",
  greenDim:  "rgba(76,175,114,0.15)",
  greenRing: "rgba(76,175,114,0.25)",

  red:       "#F87171",
  redDim:    "rgba(248,113,113,0.15)",
  redRing:   "rgba(248,113,113,0.25)",

  amber:     "#F59E0B",
  amberDim:  "rgba(245,158,11,0.15)",
  amberRing: "rgba(245,158,11,0.25)",

  teal:      "#2DD4BF",
  tealDim:   "rgba(45,212,191,0.15)",
  tealRing:  "rgba(45,212,191,0.25)",

  sky:       "#38BDF8",
  skyDim:    "rgba(56,189,248,0.15)",
  skyRing:   "rgba(56,189,248,0.25)",

  pink:      "#EC4899",
  pinkDim:   "rgba(236,72,153,0.15)",
  pinkRing:  "rgba(236,72,153,0.25)",

  purple:    "#A78BFA",
  purpleDim: "rgba(167,139,250,0.15)",
  purpleRing:"rgba(167,139,250,0.25)",
} as const;

/** Lead/campaign status → badge colors */
export const STATUS_CFG: Record<string, { bg: string; bd: string; fg: string }> = {
  pending:        { bg: C.surface3,   bd: C.border2,   fg: C.text2 },
  calling:        { bg: C.blueDim,    bd: C.blueRing,  fg: C.blue },
  connected:      { bg: C.tealDim,    bd: C.tealRing,  fg: C.teal },
  qualified:      { bg: C.pinkDim,    bd: C.pinkRing,  fg: C.pink },
  not_interested: { bg: C.redDim,     bd: C.redRing,   fg: C.red },
  booked:         { bg: C.greenDim,   bd: C.greenRing, fg: C.green },
  failed:         { bg: C.redDim,     bd: C.redRing,   fg: C.red },
  voicemail:      { bg: C.purpleDim,  bd: C.purpleRing,fg: C.purple },
  active:         { bg: C.greenDim,   bd: C.greenRing, fg: C.green },
  paused:         { bg: C.amberDim,   bd: C.amberRing, fg: C.amber },
  draft:          { bg: C.blueDim,    bd: C.blueRing,  fg: C.blue },
  completed:      { bg: C.surface3,   bd: C.border,    fg: C.text2 },
  in_progress:    { bg: C.blueDim,    bd: C.blueRing,  fg: C.blue },
  no_answer:      { bg: C.surface3,   bd: C.border,    fg: C.text3 },
  busy:           { bg: C.amberDim,   bd: C.amberRing, fg: C.amber },
  initiated:      { bg: C.surface3,   bd: C.border,    fg: C.text3 },
  ringing:        { bg: C.skyDim,     bd: C.skyRing,   fg: C.sky },
};

/** Qualification score → badge colors */
export const SCORE_CFG: Record<string, { bg: string; bd: string; fg: string; icon: string }> = {
  hot:  { bg: C.amberDim, bd: C.amberRing, fg: C.amber, icon: "🔥" },
  warm: { bg: C.pinkDim,  bd: C.pinkRing,  fg: C.pink,  icon: "🌤" },
  cold: { bg: C.skyDim,   bd: C.skyRing,   fg: C.sky,   icon: "🧊" },
};

/** Card shadow */
export const SHADOW = "0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.25)";
export const SHADOW_FLOAT = "0 2px 4px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.4), 0 20px 48px rgba(0,0,0,0.3)";
