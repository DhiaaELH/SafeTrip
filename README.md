# SafeTrip

## Guide: install and run the app on your phone

No coding experience is needed. Follow the steps in order. The app runs on **Android**, and its server is already online, so you only set up the phone app.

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

A personal safety app for trips: you share your journey with people you trust, and they are alerted if something goes wrong.

- **Trusted contacts**: invite people who can follow your trips (they accept or decline).
- **Trips**: choose a destination (search or pin on the map), on foot, by bicycle or by car/motorbike. You get the route, the distance and an estimated arrival time that you can adjust.
- **Live tracking**: your position is shared on a map with your contacts during the trip only.
- **Unusual situations**: the app detects a long stop, a detour, a big delay, or movement that is too fast (possible stolen phone).
- **"Are you safe?" check**: before any alert, you have 60 seconds to answer. With no answer, your contacts are alerted.
- **SOS button**: alert your contacts immediately with your last position; a button calls the police (197).
- **Companion view**: contacts see your position, status and arrival time, and can ask "Are you OK?".
- **History**: past trips, with their checks and alerts.
- French, Arabic and English; light and dark mode.
