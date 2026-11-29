# SafeTrip

## Guide: install and run the app on your phone

Follow the steps in order. The app runs on **Android**, and its server is already online, so you only set up the phone app.

**On your phone**

1. Open the **Play Store**, search for **Expo Go**, and install it.

**On your computer (Windows, Mac or Linux)**

2. Install **Node.js**: go to [nodejs.org](https://nodejs.org), download the **LTS** version, and install it, accepting the default options.
3. Download the app:
   - Easiest: on this GitHub page, click the green **Code** button → **Download ZIP**, then unzip the file (right-click → *Extract All*).
   - Or, if you have Git installed: `git clone https://github.com/DhiaaELH/SafeTrip.git`
4. Open a terminal **inside the `app` folder** of the download:
   - Windows: open the `app` folder in File Explorer, click the address bar, type `cmd`, and press Enter.
   - Mac: right-click the `app` folder → *New Terminal at Folder*.
5. Install the app's libraries (this takes a few minutes the first time):
   ```
   npm install
   ```
6. Start the app:
   ```
   npx expo start
   ```
   A **QR code** appears in the terminal. Leave the terminal open while you use the app.

**Back on your phone**

7. Connect the phone to the **same Wi-Fi** as the computer.
8. Open **Expo Go** → **Scan QR code**, and scan the code in the terminal. The app opens after a few seconds.
9. Create an account, or tap one of the test accounts on the login screen.

**If the QR code doesn't connect** (different networks, or a school or work Wi-Fi), stop the terminal with `Ctrl + C`, then start again with:
```
npx expo start --tunnel
```

When the app asks, allow **location** (needed to follow a trip) and **notifications** (for alerts).

## What is SafeTrip?

A personal safety app for trips, accidents and emergencies. You share your journey with people you trust, the app watches for anything unusual, and it guides you when something goes wrong, even without internet.

**Trips and tracking**
- Trip to a destination (search or pin on the map; start from your position or anywhere), on foot, by bicycle or by car/motorbike. You get the route, distance and arrival time, and you can adjust the duration with a slider.
- **Timer** with no destination ("check on me in 45 min"), and **group trips** where everyone sees who has arrived.
- Live map with the path travelled and the remaining route; favourite places; a safety margin.
- Safety options for each trip: safe route at night (lit, busy streets), crash detection, taxi/louage plate photo, audio or video recording during an alert, alerting nearby volunteer first-aiders, and a checklist before you go.

**Detection and alerts**
- Detects a long stop, a detour, a big delay, movement that is too fast (possible stolen phone) and a violent impact (possible crash).
- **"Are you safe?"** check before any alert (60 s, 30 s after an impact). With no answer, or if you ask for help, your contacts are alerted with your last position.
- **SOS button** (5 s to cancel); shake the phone to trigger an SOS; a call button for the police (197).
- **"I'm OK" PIN** and a **duress PIN** that seems to cancel the alert but silently warns your contacts.
- Low-battery warning (your contacts get your last position); weather alerts (storm, heavy rain, wind, heat, fog); a break reminder after 2 h of driving; community-reported **danger zones**, announced when you get close.

**Emergency (works without an account)**
- Offline **first-aid guide** with illustrated steps: road accident, CPR, recovery position, choking, bleeding, burns, fainting, fractures, heatstroke, scorpion sting, snake bite, seizure, severe allergy. Steps can be read aloud.
- **CPR coach** (110/min metronome, counter, rescue breaths).
- **Emergency numbers** (190, 197, 198, 193) and a "what to say" script with your address and GPS position.
- **Medical ID** (blood type, allergies, treatments, emergency contact), viewable without logging in and shareable with your contacts during an alert.
- **Help nearby**: hospitals, pharmacies, police, fuel stations, safe places, rest areas.
- **Accident report** with photos, exported as a PDF; a **breakdown** checklist with your assistance number; a **fake incoming call**; first-aid **quizzes and badges**; and **volunteer first-aiders** alerted within 2 km.

**Contacts and companion view**
- Trusted contacts accept an invitation. They see your position, status and arrival time live, and can ask "Are you OK?" (you answer in one tap). During an alert they see the taxi plate photo, recordings and your medical info if you shared it.

**My protection**
- Your shield shows how protected your account is: wooden, then steel, then sun, as you set up trusted contacts, your medical ID, the "I'm OK" and duress PINs, shake-to-SOS, trip safety options, first-aid quizzes and volunteering. Tap the shield to see what is missing and turn it on.

**History and app**
- Trip history with checks and alerts, a shareable safety log, and a weekly safety summary.
- Positions are kept while offline and sent later; the map around you can be downloaded for offline use.
- French, Arabic and English; light and dark mode; larger text and read-aloud alerts.
