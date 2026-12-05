# Logn: product notes

How I thought about Logn as a product, not only as code: who it is for, what each screen is meant to change, how I would know it works, and what I left out on purpose. Logn is a portfolio demo with simulated data, so the numbers here are what I would measure, not results.

## The problem

A small fleet (a ferry, a few tour boats, some fishing vessels) runs on experience and radio calls. Two things go wrong slowly and quietly:

1. **Boats get hit hard.** Pushing on through waves too fast slams the hull. Each hit stresses the boat, the engine mounts and the people on board, and the skipper often does not feel how hard it was. The office only hears about it when something breaks or a passenger complains.
2. **Boats get expensive.** A fouled hull or a damaged propeller makes every trip burn a little more fuel than the last. No single trip looks wrong, so it goes unnoticed until the fuel bill or the next haul-out.

Both are visible in data the boat already produces (position, speed, fuel, motion), but nobody has time to read raw sensor logs.

## Who it is for

| Person | Where | What they need | Screen |
| --- | --- | --- | --- |
| **Skipper** | At the helm, glancing between waves, gloves on, sun or darkness | One clear instruction now, not a dashboard | Helm view |
| **Fleet or operations manager** | At a desk, once a day or once a week; on the phone in between | Which boat or trip needs attention, and why; whether things are getting better | Fleet, Alerts, Trips, Week by week; the phone app away from the desk |
| **Owner** | Monthly | Is the fleet safer and cheaper to run than last month? | Fleet figures, Week by week |

The skipper and the manager want opposite things from the same data: the skipper wants less on the screen, the manager wants to dig. That is why there are two screens and not one responsive one.

## What each part is for

| Question | Where it is answered | Design choice |
| --- | --- | --- |
| What should I do right now? | Helm: one message at a time | Priority order: alert in progress (critical first), then speed advice, then "within limits". A busy helm screen gets ignored. |
| What went wrong this month, and where? | Fleet map, Alerts | Every hard hit is a point on the map; selecting it replays that moment. |
| Why did this alert fire? | Trip replay | Every alert keeps its window, peak and threshold; the charts share one time axis, so the cause is visible next to the effect. |
| Which boat is slowly getting worse? | Maintenance card | A trend over 10 days against the boat's own first week, not a single-trip threshold. |
| Is it getting better? | Week by week | Time above the safe speed and hard hits per vessel and week, and a plain-language finding when both fall clearly. |
| What is happening at sea now? | Live (simulated) | Each boat's route so far on the map, one boat selected to follow it; alerts appear as they happen; the helm view follows the same clock. |
| Does anything need me while I am away from the desk? | Phone app | The fleet's figures, the vessels that need a check and every alert, readable from the last copy when there is no signal. |

## Decisions and trade-offs

- **Alerts tell you what to do.** "Impact of 4.1 g, speed 19.6 kn, safe speed 18 kn" is a coaching point; "Impact detected" is noise.
- **One problem, one alert.** A trip that ran too fast used more fuel per mile; raising a second alert for the fuel would only repeat the news and train people to ignore alerts.
- **Speed is the skipper's choice, fuel efficiency is the boat's.** The whole-trip fuel rule compares fuel burned against what the boat should need *at the speeds it sailed*. Fuel per mile would punish a fast trip and blame the hull for the skipper's choice; the weekly view covers speed instead. I changed the rule to this after the simulation showed the old one confusing the two.
- **Report what changed, never why.** The weekly finding says Lundi's time above the safe speed and its hard hits both fell. It does not claim a cause: the data cannot tell a talk with the skipper from calmer seas. The manager can ask.
- **Coaching, not surveillance.** Monitoring skippers can feel like being watched. The screens name vessels, not people, show improvements as prominently as problems, and suggest sharing what a crew does well. There is deliberately no leaderboard.
- **Alerts are decided in one place.** The Python rules are the single source of truth and are tested against planted problems; the browser only shows results. A real product would run them where the data lands, not in each client.

## How I would know it works

If this were a real product, these are the numbers I would watch, roughly in order of importance:

1. **Hard hits per 100 hours at sea, per vessel, week on week.** The outcome that matters: fewer hits means less damage and fewer injuries.
2. **Time above the safe speed in moderate and rough seas.** The behaviour that drives the outcome, and the thing a skipper can change.
3. **Days from a maintenance alert to the check being done**, and how often the check found something. This measures whether the alert is trusted and whether it is right.
4. **Alerts acknowledged or dismissed as noise** (not built yet, see below). A rising dismiss rate is the early sign of alert fatigue.
5. **Use:** how many skippers keep the helm view on during a trip; how often the manager opens the weekly view, and the phone app between visits to the desk. A screen nobody opens changes nothing.

Each rule should also have a measured false-alert rate before it pages anyone. In the demo that is a test (every planted problem raises exactly its alert); with real data it would be a review of the first weeks of alerts with the skippers.

## What I left out on purpose

- **Accounts, roles and multiple fleets.** Necessary for a product, not for showing the idea.
- **A backend and real ingestion.** The data is static JSON generated at deploy. A real system needs a gateway on board that buffers readings while out of coverage, an API that accepts them late and out of order, and rules that run as data arrives.
- **Acknowledging alerts and adding notes.** The most important missing piece for the manager (see next steps).
- **Weather and sea state from a forecast.** The simulation gives each day a sea state; a real safe speed would come from wave height and period along the route.
- **Push notifications on the phone app.** The app shows the alerts when opened; telling the manager about a critical one as it happens needs the real ingestion first.

## Next steps, in order

1. **Close the loop on alerts.** Acknowledge, add a note ("hit a log, checked the hull, fine"), and see open versus handled. Without it, alerts pile up and stop meaning anything.
2. **A weekly summary sent to the manager.** The weekly view as a short email or message: what got better, what needs a check. Managers do not open dashboards; they read their inbox.
3. **Real ingestion.** A small on-board logger, an endpoint that accepts batches, and the same rules running server-side with the same tests.
4. **A skipper's own page.** Their trips, their hits, their time above the safe speed, compared with their own past and not with colleagues.
5. **The helm view as an app** on a rugged tablet, working offline.

## How I would validate before building more

Talk to three to five skippers and one or two operations managers; ride along on a trip if possible. Test the helm view on a tablet in daylight, with gloves, at a glance of one or two seconds. Show the weekly view to a manager and ask what they would do with it; if the answer is "nothing", it is the wrong view.
