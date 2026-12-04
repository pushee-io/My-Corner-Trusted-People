# East Legon Ask to Trusted Hire

## What a resident can do on this candidate

“My pipe is leaking. Who can come today in East Legon?” brings back up to three authorized provider cards. Each card explains the matched trade and area, identifies recorded checks separately, and includes eligible job and review evidence when available. The current provider model has an undated availability note. Ask now says the preferred time needs confirmation. The resident can open the exact cited provider, review the matched service and preferred date, and send one request. If a connection drops after submission, a retry returns the same request.

The assigned provider’s acceptance or decline, private reply and timeline entry save together. The resident can see the accepted state. Replaying a provider decision creates one reply. Both participants must confirm job completion before a resident can leave a verified-job review. A public card and its AI response use coarse neighborhood information. Private job location and message content stay in their authorized workflows.

## Baseline on December 4, 2026

| What was checked | Finding |
| --- | --- |
| GitHub main and released Preview | Main `0f8ee3184a0d2e1fdbf1415da667efc1799d90b1` contains PRs #179–182. Preview 60 has the same source. EAS build `3cb7fbee-21e7-4e4c-8a28-56958bc18023`. APK SHA-256 `6004c70f0fa5cfe3804599fddbd46fe1e5cd87e3a1da29c2ed701f51e7f1ad98`. |
| Home and prior acceptance | Reviewed [continuation](UI_MODERNIZATION_CONTINUATION_2026.md), [Home spec](ui-reference/home/HOME_UI_SPEC.md), [approved reference](ui-reference/home/approved-home-reference.png), [current reference](ui-reference/home/current-home.jpg) and [latest Home media notes](UI_HOME_MEDIA_CHARACTER_REVIEW_2026.md). The Home Ask handoff, Hire entry, feed and navigation are merged. Final visual and motion acceptance remains separate. |
| Preview search and coverage | The active Ask edge function was version 21. A read-only query with the designated ordinary QA resident’s database role found two covered East Legon plumbing providers, zero for the no-match control, and denied an unassigned neighborhood. Both matching listings were seeded examples. The new hire RPCs were absent. |
| Existing hire workflow | Provider profiles already put Start request above reviews. Create and Review already required acknowledgment and allowed reviewing before submission. Roles, job safety, eligible reviews, request notifications and attachment retry handling already existed. |
| Problems isolated | The previous Ask answer placed stale provider availability beside a fresh search time. A multi-trade profile could choose an unrelated trade, and the request editor used sample requester, location and scheduling defaults. The original request creation, timeline writes and provider reply could succeed separately. The response screen also navigated away on an unavailable request. |

## Changes and evidence

| Case | What was verified |
| --- | --- |
| Match and ordinary variants | Edge tests cover plumber, leaking pipe, pipe repair, the named East Legon question and the three-provider cap. Source authorization runs before display. Service and requested date survive opening the profile. A resident chooses a service when there is no single eligible choice. |
| No match, partial, unavailable | Zero suitable providers gets its own result and existing Browse Trusted Hire action. An unavailable provider lookup offers retry. A partial source failure retains the other authorized evidence. No fallback provider or invented citation is supplied. |
| Stale information and trust | An undated “Today after 3 PM” sample does not become a booked or confirmed slot. Phone, identity and credentials use affirmative moderator-reviewed signals only. The recent job count requires two-party completion within 30 days. Verified reviews require the existing eligible job evidence. |
| Access and state | The full database reset and RLS suite includes the resident and assigned provider through acceptance, private job-safety flow, both confirmations and one eligible review. It rejects premature reviews, wrong trade, wrong neighborhood and ineligible participants. Existing tests deny an unassigned provider access and private address column access. No raw private message is a retrieval source. |
| Interrupted requests and drafts | The mobile suite covers keeping text and attachments through review/back and an interrupted attachment submission. The database replay creates one committed request and one initial timeline entry, including after a provider subsequently pauses. Retrying an acceptance produces one provider reply and one acceptance timeline entry. The response screen retains its draft on failure. Ask retains the question during a transport failure. Backgrounding, signing out and changing accounts still clear private Ask context. App termination/resume of a pending draft needs its own device check. |
| Android artifacts | TypeScript, 740 mobile tests in 122 suites, 78 Edge tests, three anonymous-report tests and Android Hermes export passed locally. Mobile, Media Functions and Database CI passed on GitHub. The export is a bundle from the candidate, not an installable Preview release. Database CI resets a disposable Supabase database. The unchanged MP4 sanitizer test now creates a deterministic sample timeline for CI's FFmpeg encoder. |
| Home checkpoint | [Draft PR #184](https://github.com/pushee-io/My-Corner-Trusted-People/pull/184) is independent of the hire migration. It shows up to two authorized items, a current RSVP and a clean dated neighborhood notice. The section disappears when both are absent. Its branch passed 739 mobile tests in 122 suites and its Android export. Normal regional announcements remain in the existing Agency Broadcast area. |

[Before card](evidence/east-legon/ask-before.png) · [After card](evidence/east-legon/ask-after.png). Both use the actual Ask screen rendered at a 393 × 852 web viewport with explicitly labeled fictional data.

## Device and timing

The hash-verified Preview 60 APK was installed on a clean Pixel 6 AVD, Android 15/API 35, x86_64, default hosted connection with no traffic shaping. The signed-out welcome screen rendered. Three force-stop cold Activity launches took **2,060 / 2,192 / 2,561 ms**; median **2,192 ms**. Android Activity launch timing ends before a signed-in Home or useful Ask answer. [Baseline run and screenshot](https://github.com/pushee-io/My-Corner-Trusted-People/actions/runs/47426656023)

The actual candidate Ask screen and Home Today component also ran in Expo Go 54 on a Pixel 6 AVD, API 35/x86_64. A fictional local transport returned one East Legon provider. From Ask dispatch to layout of the actionable card, three runs measured **434 / 103 / 81 ms** (median **103 ms**). With an injected 800 ms wait, three runs measured **831 / 829 / 844 ms** (median **831 ms**). The device accessibility tree contained View provider. The native Retry question button recovered an injected disconnection. Today displayed a saved event and current notice. These are local sample timings from a development host. The regular signed-in Preview flow and live resident network were outside this fixture. [Native Ask](evidence/east-legon/candidate-ask-slow.png) · [Native Today](evidence/east-legon/candidate-today.png)

In the Android-size React Native Web check on Chromium 158, Linux x86_64 Intel Xeon Platinum 8573C, a scripted tap through the first sample provider card took **120 / 79 / 76 ms** with zero injected transport delay and **857 / 860 / 1,340 ms** with an 800 ms delay. There are three observations per condition. These measure the local sample harness. Live AI latency and resident-perceived usefulness require the signed-in trial.

## Preview verification and pilot

For staged verification, the candidate requires the scoped hire migration, the matching Ask edge revision and the Android client from this branch. Keep the current verified Preview 60 as the comparison. With staging approval, apply to Preview, check both old and new client behavior, then repeat the resident-to-provider trace on an authorized regular pilot QA login and a consenting or fictional provider. A signed-in full-app trace, physical-device TalkBack, accessibility at larger sizes through the full request, and resident-network timings remain open. Exact event, conversation and request routes exist in the app. Group replies and followed-provider alerts need an authorized target contract and opt-in delivery evidence before testing them as exact-target notifications.

Use the [four-week pilot and consented measurement instructions](EAST_LEGON_FOUR_WEEK_PILOT.md) and its 45-second sample-demo outline. Separate recruitment, synthetic QA and genuine resident service outcomes in every report.
