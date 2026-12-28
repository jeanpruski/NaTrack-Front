# NaTrack and Strava

NaTrack tracks running, walking, swimming and strength training. Athletes connect their own accounts through OAuth in **Mon compte**. Automatic imports use the Strava activity webhook. The app fetches the activity, verifies the athlete and retains the activity ID, title, local date and start time, sport, distance in metres and duration in seconds. Distance sports use moving time first and elapsed time as a fallback. Only timed distance activities contribute to speed. Strength sessions use elapsed time first to include recovery intervals, falling back to moving time. They contribute to total duration and session counts.

## Data flow

- Run, TrailRun and VirtualRun map to course. Walk and Hike map to marche. Swim maps to natation. WeightTraining, Workout and Pilates map to renforcement. Other sports are skipped.
- The same webhook handles creation, updates and deletion. NaTrack refetches the activity, verifies its owner and updates linked fields. A deletion event requires confirmation from the activity endpoint (HTTP 404). Temporary failures are retried. An athlete can request up to 200 recent activities from the last 30 days, complete a chosen year or import a personal activities.csv archive. Annual recovery fills missing durations for linked records and adds missing activities. Potential duplicates are left untouched. Opening the dashboard reads NaTrack's database.
- Active members can enable or withdraw public summaries in **Mon compte**. The project administrator confirmed consent for the six existing linked members. New accounts default to private summaries. When enabled, anyone can see first name, day, sport, distance and duration in feeds, profiles, calendars and leaderboards, even for activities marked Only You. Only the owner sees Strava activity identifiers, titles, exact times and routes. This display conflicts with the API Agreement's display restrictions unless Strava grants an exception. Member consent alone does not grant an exception. Members may choose to submit their own original activity file and share date, sport, distance and duration with signed-in members. When public sharing is off, the team sees the submitted fields independently of later API updates. Public summaries take precedence whenever sharing is on. Members can withdraw file sharing from their account.
- CSV imports can fill a missing duration without replacing edits. API sync uses the current Strava values. Each linked activity can be refreshed individually, including older activities.
- Opening **Tracé** retrieves the detailed activity’s polyline or summary polyline. Coordinates are neither persisted in the database nor included in lists or exports. The athlete can opt into a street map. Only then does the browser request tiles for the viewed area from OpenStreetMap.
- Disconnecting removes stored connection tokens. Athletes can delete individual stored activities from their profile.
- The callback and subscription paths are `/api/strava/callback` and `/api/strava/webhook`. Configure the public host in the API environment.

## Checks before publishing

Verify the OAuth redirect, webhook subscription and account capacity with the actual Strava application. Check the branding requirements and the connect button against the approved assets. Capture the account screen, connected state, personal import log and both visibility settings for review.

[Activity API](https://developers.strava.com/docs/reference/) · [Webhooks](https://developers.strava.com/docs/webhooks/) · [API Agreement](https://www.strava.com/legal/api)
