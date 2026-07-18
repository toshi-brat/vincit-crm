# MBBS Pipeline Redesign — Proposal for Team Feedback

Status: **DRAFT — not built yet.** This is for the team to review and react to. Nothing changes in the CRM until this is agreed and signed off.

---

## 1. Why we're changing anything

The current MBBS pipeline has 13 "stages" (columns), but they're actually doing three different jobs at once:

1. **Progress** — how far along we are with a lead (New → Contacted → Qualified → Won)
2. **A fact about the lead** — their preference or situation (Only India, India or Abroad, Non-MBBS, NEET-27)
3. **An outcome** — the conversation is over, one way or another (Lost, Not Interested, Invalid)

Because all three live in the same single "stage" field, a lead can only be in **one** of these at a time. That causes real problems today:

- If someone is **Qualified** but wants **Only India**, we're forced to pick one stage. Whichever we pick, we lose the other piece of information.
- The moment a lead is tagged **Non-MBBS** or **NEET-27**, we lose their call history — was it Contacted? Follow-Up? Gone.
- **Lost, Not Interested, and Invalid** all effectively mean "no" but only **Lost** is marked as a true dead-end in the system. The other ~270 leads across Invalid/Not Interested/NEET-27/Non-MBBS are technically still "active" in reports and dashboards, even though nobody is calling them. This inflates our active pipeline count and makes real work harder to see.
- **Invalid** currently mixes two unrelated situations — "wrong/dead number" (a data problem) and "not interested" (a real rejection). These need different handling.

**The fix:** separate these three jobs. Stage = progress only. Preferences and facts = separate fields that stay attached to the lead no matter what stage they're in. Outcomes = a small, clearly-marked set of "closed" stages.

---

## 2. The 10 real-world scenarios that shaped this

These are the actual call outcomes the team described, and how each one is handled cleanly under the new design:

| # | Scenario | What happens to the lead |
|---|---|---|
| 1 | No one picks up | Stage → **Call Back**, follow-up date set for retry |
| 2 | Number is invalid / wrong / no incoming calls | Stage → **Invalid** |
| 3 | Picked up, says "wrong number" | Stage → **Invalid** |
| 4 | Picked up, not interested in MBBS at all | Stage → **Not Interested** |
| 5 | Picked up, wants to apply next year (e.g. 2027) | Stage → **Nurture (Next Cycle)**, exam year field set, follow-up date set months ahead |
| 6 | Someone else picks up, says call back later | Stage → **Call Back**, follow-up date + note on who picked up |
| 7 | Picked up, interested, wants details sent by WhatsApp/email | Stage → **Qualified / Details Sent**, follow-up date set for the next call |
| 8 | Second call to someone we sent details to | Stage → **Follow-Up** (repeatable — can happen more than once) |
| 9 | Still interested after follow-up(s) — ready for a senior counsellor | Stage → **Senior Session**, lead is escalated to a senior (see §4) |
| 10 | Senior counsellor calls, resolves doubts, follow-ups continue | Stays in **Senior Session** until the senior moves it to Won / Lost / Nurture |

Every one of these maps to exactly one stage move — no ambiguity about where a lead should sit after a call.

---

## 3. Proposed stages

### Active — still being worked
| Order | Stage | Meaning |
|---|---|---|
| 0 | **New** | Not contacted yet |
| 1 | **Call Back** | Tried, no answer / busy / wrong person picked up — needs a retry |
| 2 | **Contacted** | Spoke briefly, interest not yet clear |
| 3 | **Qualified / Details Sent** | Real interest confirmed, information sent, next call scheduled |
| 4 | **Follow-Up** | Ongoing conversation — can be revisited multiple times |
| 5 | **Senior Session** | Escalated to / being handled by a senior counsellor |

### Parked — not active right now, but not dead
| Order | Stage | Meaning |
|---|---|---|
| 6 | **Nurture (Next Cycle)** | Interested, but for a future exam year — revisit later |

### Closed — outcome reached (excluded from active work, counted correctly in reports)
| Order | Stage | Meaning |
|---|---|---|
| 7 | **Won** | Admission secured |
| 8 | **Not Interested** | Reached them, they said no |
| 9 | **Invalid** | Wrong/dead number, no way to reach them |
| 10 | **Lost** | Was in active conversation, then dropped out (fees, competitor, went silent, etc.) |

That's **11 stages**, down from 13, with every stage meaning exactly one thing.

---

## 4. Senior vs Junior members

Two ways a lead reaches a senior counsellor:

1. **Direct assignment** — a lead is assigned straight to the senior (same as today's normal assignment).
2. **Escalated by a junior** — a junior working a lead flags it "assign to senior for follow-up." The junior **keeps** the lead (doesn't lose ownership/credit for it); the senior gets it added to a separate "Senior follow-ups" queue.

**This escalation system is already built and live** — it was shipped a few days ago. A senior's dashboard already separates:
- Leads assigned directly to them (normal view)
- Leads escalated to them by a junior, with who sent it and their note (separate "⚡ Senior follow-ups" section)

**Not yet built:** a way to mark which team members are "senior" in the system, so the "assign to senior" picker only shows actual seniors (right now it shows everyone). Small addition once this doc is approved.

---

## 5. What moves out of "stage" and into fields

These stop being pipeline columns and become attributes on the lead instead — so they no longer erase a lead's call-progress history:

| Old stage | Becomes | Why |
|---|---|---|
| Only India | **Destination preference** field (Only India / India + Abroad) | It's a fact about the student, not a call outcome |
| India or Abroad | Same field, other value | Same |
| Non-MBBS | **Course interest** field, lead still gets a real Not Interested/Nurture status | We can still filter/find these leads for a future campaign, without losing their call history |
| NEET-27 | **Nurture (Next Cycle)** stage + exam year field (already exists in the system) | Keeps them trackable by exact year, not just a generic bucket |

---

## 6. What happens to existing leads

We currently have **2,764 MBBS leads**. Nothing gets deleted — this is a rename/remap, not a data wipe. Rough mapping (final list will be shared for sign-off before anything runs):

| Current stage | Leads | Moves to |
|---|--:|---|
| New | 2151 | New (unchanged) |
| Not Answered | 30 | Call Back |
| Contacted | 155 | Contacted (unchanged) |
| Qualified | 16 | Qualified / Details Sent |
| Follow-Up | 44 | Follow-Up (unchanged) |
| NEET-27 | 78 | Nurture (Next Cycle), year field set to 2027 |
| Invalid | 243 | Invalid (unchanged, now correctly marked closed) |
| Not Interested | 18 | Not Interested (unchanged, now correctly marked closed) |
| Non-MBBS | 8 | Not Interested + course-interest field set |
| Only India | 1 | Qualified (its real stage) + destination field set |
| India or Abroad | 1 | Qualified (its real stage) + destination field set |
| Lost | 19 | Lost (unchanged) |
| Won | 0 | Won (unchanged) |

No lead's phone/email/comment/call history is touched — only which column it sits in, plus the new fields getting filled in where we can infer them.

---

## 7. Open questions for the team

1. **Does the 10-scenario → 11-stage mapping in §2/§3 match how you actually work calls?** Anything missing — a call outcome that doesn't fit any of these?
2. **"Invalid" vs "Not Interested" split** — do we agree these should be two separate closed reasons (data problem vs real rejection), or should they stay combined?
3. **Reporting**: should **Invalid** leads count toward our "lost" rate, or be excluded entirely (since they were never really reachable)? This affects win-rate numbers on the dashboard.
4. **Follow-Up being repeatable** — is one "Follow-Up" stage enough, or do we want to see *how many* follow-up calls a lead has had (e.g. Follow-Up 1, Follow-Up 2)? (Leaning toward: keep one stage, but the follow-up date + activity history already shows the count — avoids stage-count creep.)
5. **Senior Session** — should this be one stage regardless of how many senior calls happen, or split further (e.g. "Senior — Session Booked" vs "Senior — In Progress")?

---

## 8. What does NOT change

- Comments, activity history, notifications, escalation (⚡) system — all stay exactly as they are.
- Careers vertical pipeline — untouched, this proposal is MBBS-only.
- No lead data is deleted. This is a stage remap + new fields, fully reversible.

---

**Next step:** share this with the team, collect feedback on the 5 open questions above, then come back and we'll finalize before any building starts.
