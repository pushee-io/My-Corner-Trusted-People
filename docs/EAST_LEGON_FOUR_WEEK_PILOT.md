# East Legon resident pilot

## What the team can use now

The November 2026 investor deck records **118/152 screened registrations** in the self-reported East Legon area, including **37 residents**. There were 47 service-provider registrations across all areas. Pages 6, 7 and 17 describe recruitment. Page 19 defines first useful action, return, alert re-engagement and service outcomes. The deck gives a plumbing example on page 2. It provides neither a count of resident needs by trade nor a numeric reply deadline. A separate October registration-report preview is labeled synthetic.

Use **about 30 activated residents and 20 genuine requests** as four-week planning targets. Invite consenting residents from one contiguous part of East Legon. Participation and access to useful help are voluntary. Signups, testing assignments, investor recordings and unfulfilled requests have separate counts.

| When | What the East Legon team does | What to record |
| --- | --- | --- |
| Before the first measured request | Ask each consenting resident about their most recent actual local service need and what they did first. Deduplicate by resident within each trade. Select the two trades with the largest counts for which an eligible provider agrees to receive requests in that area. If an unserved trade ranks higher, record it and the reason for deferral. | Anonymous counts for each trade over residents interviewed, observed prior alternatives, exact scope of coverage and participating providers. Agree and date one reply window with providers and residents. The calculator accepts elapsed hours around the clock. A business-hours agreement needs its own calendar before using a response-rate denominator. |
| Week 1 | Enroll the initial cohort on the same schedule where feasible. Verify neighborhood membership and offer a short demonstration with separate sample data. Let residents bring their own needs. | Consented roster, first genuine useful action and activation time, previous alternative, successful and failed Ask attempts. Record whether an ambassador helped. |
| Week 2 | Observe Ask through review-before-send, provider acceptance, decline or a useful question, and the resident’s next step. Record failed or abandoned requests. | Link anonymous request aliases to committed jobs and the first appropriate provider reply. Compare replies against the agreed window and check replayed requests only once. Record cases in which the resident continued by another route. |
| Week 3 | Observe a saved event or relevant notice. For residents who opted in, follow an existing request, message or event notification to its destination. Also observe ordinary sessions without prompting. | Record a subsequent save, reply, relevant update check or request, with origin and whether the action concerned the notified item. An app launch, notification tap or mark-as-read alone is insufficient. |
| Week 4 and follow-up | Compare week-four actions for residents with a full observation period. Reconcile both parties’ completion and any linked review. Finish late entrants’ four-week follow-up after the calendar pilot ends. | Report numerators, denominators, missing observations, failure categories, opt-outs and unresolved jobs. Report week four separately from the deck’s planned day-7 and day-30 measures. |

## Evidence and measurement

Use the existing request, provider response, job safety and review records for service outcomes. A separate consented observation sheet supplies the few items those records cannot see. The development console has no production analytics sink. The private Ask run records contain retrieval time, server answer time, source opens and voluntary feedback. They do not measure when a useful card first appears on the resident’s device.

| Measure | Numerator and denominator or timing rule |
| --- | --- |
| Activation | Consented pilot residents who complete their first genuine useful action / consented enrolled residents. Include residents who never activate in the denominator. |
| Useful answer | Resident confirms that a resolvable result or supported next action would help / all observed genuine Ask attempts, including failures and abandonment. Start the clock at Send and stop when that actionable content first renders. Confirm usefulness afterward. Publish median, p90, sample size, test device and connection. Mark an unknown-availability card useful only when the resident can and wants to take its suggested action. |
| Genuine requests and acceptance | Count distinct committed jobs for real needs. Count residents requesting / enrolled residents, and accepted jobs / genuine jobs. Use the request key to reconcile retries. A draft or a screen tap has no committed job. Give abandoned drafts their own observed failure count. |
| Appropriate replies | Jobs with a substantive provider reply within the agreed elapsed time / genuine jobs whose entire reply window has elapsed at cutoff. Count a relevant clarifying question, an actionable decline or a specific acceptance. A read receipt or automated acknowledgment does not qualify. Record the earliest appropriate reply. Display unresolved, late and still-maturing jobs separately. Without an agreed window, withhold the rate. |
| Completion and reviews | Jobs with both parties’ confirmations / genuine jobs. Reconcile against completed safety sessions. Count linked eligible reviews / confirmed jobs from the linked review records. A single party’s completion is pending. |
| Meaningful week-four return | Distinct activated residents with a reply, save, purposeful check of a relevant update, or request on activation days 22–28 / activated residents whose full 28 days have elapsed. Deduplicate by resident. Show distinct residents by unprompted, notification-driven, ambassador-assisted and unknown origin. A resident can appear under several origins on different visits. |
| Notification result | Opted-in notification sessions resulting in a useful action on the same target / observed opted-in notification sessions. The denominator includes tap-only sessions. Record deliveries and opt-outs separately if available. A target-specific action can be described as notification-driven, not proof the notification caused it. |

### Run the anonymous report

Keep the live observation file on authorized team storage. Do not commit it. The checked-in test cases are entirely fictional. The CLI produces aggregate JSON and rejects unrecognized fields. Only positively enrolled, consenting pilot residents count. Always mark QA and demo accounts accordingly, including during genuine-looking walkthroughs. Keep the alias-to-source mapping restricted to the pilot lead.

```sh
node --test scripts/east-legon-pilot.test.mjs
node scripts/east-legon-pilot.mjs /path/to/private-anonymous-observations.json
```

Use UTC ISO timestamps such as `2026-12-04T12:00:00Z`. A new file can start with `{"asOf":"2026-12-04T12:00:00Z","replyWindowHours":null,"residents":[],"asks":[],"requests":[],"visits":[]}`. Choose the two named trades from the intake ranking before assigning slots 1 and 2.

| List | Fields |
| --- | --- |
| residents | Unique alias such as `r001`, `population` of pilot, qa or demo, `consented`, `enrolledAt` and optional `activatedAt`. The alias field is `id`. |
| asks | Unique `id` such as `a001`, `resident`, `at`, numeric `tradeSlot`, `previous` and `outcome`. Use `usableMs` only for a confirmed useful answer. Previous alternatives are friend_family, messaging_group, known_provider, directory, walk_in, other, none or unknown. Ask outcomes are useful, no_match, availability_unknown, irrelevant, unavailable and abandoned. |
| requests | Unique `id` such as `j001` per committed job, `resident`, submission `at`, `genuine`, optional `appropriateReplyAt`, `acceptedAt`, `residentConfirmedAt`, `providerConfirmedAt`, `eligibleReviewAt`. Use the actual first qualifying response and the two existing confirmation timestamps. |
| visits | Unique `id` such as `s001` per observed session, `resident`, action `at`, `origin` and one qualifying `action` (reply, save, check_update or request), or open/tap if none. For notifications use boolean `sameTarget`. An ambassador-led session is classified as ambassador even if a notification is opened during it. Use unknown if intent or origin is unclear. |

Use a one-page observer tally for QA notes about failed flows, device model, actual network condition, TalkBack, larger text and whether an alternative solved the need. Record only categorical counts. Free-text queries, messages, contacts, precise addresses, screenshots with private details and production row IDs do not belong in the analytics file. Missing instrumentation or an unobserved outcome is a coverage gap. Do not convert it into a success.

### 45-second demonstration

Use a fictional resident and provider in an isolated environment with a visible **Sample data** label throughout. For a genuine resident story, obtain separate explicit permission from both parties for recording and the intended investor audience. Check the recording for identifying details before sharing. Turn off personal notifications.

| Seconds | What the viewer sees |
| --- | --- |
| 0–7 | East Legon Home. The resident asks “My pipe is leaking. Who can come today in East Legon?” |
| 7–16 | A matching service area, a checked trust signal if present, actual completed-job evidence if present, and the availability label. |
| 16–26 | Open the cited provider, tap Start request, confirm plumbing and the preferred time, review and submit once. Use fictional request text. |
| 26–35 | Switch to the sample provider and accept. Return to the resident’s exact request to show the accepted state. Label edited time jumps. |
| 35–45 | Show a separate, previously completed sample job with two confirmations and an eligible review, then a dated saved event or participating-source notice on Home. Keep those sample actions out of the pilot export. |
