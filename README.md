# Saans Saathi

A voice-first helper for TB in India. It asks people about their symptoms out loud, and during treatment it asks each day whether they took their medicine. This is a hackathon prototype. It doesn't diagnose or prescribe anything, and a health worker stays in charge.

> Saans Saathi is currently a prototype focused on improving accessible, voice-first healthcare support.

## Run it

Start Docker, then run this in the project folder:

```
docker compose up
```

Open http://localhost:3000 in Chrome or Edge. You don't need a `.env` file or any API keys.

Use `localhost`, or the browser won't allow microphone access. If there's no microphone, or the browser has no speech recognition (Firefox, for example), everything still works with the large buttons.

## What it does

Symptom Check asks for consent, then asks about cough duration, fever, night sweats, weight loss, blood in the cough and contact with someone who has TB. When an answer comes by voice, the app repeats it back and waits for a yes before moving on.

Daily Check-in asks whether the patient took their medicine today, why not if they didn't, and whether there were any problems.

The dashboard lists demo patients, each marked green, amber or red.

The app works in Hindi, English and Hinglish (English text with Hindi speech recognition). It understands common Hindi and Hinglish words such as khansi, bukhar, haan, nahi and teen hafte.

If nothing is heard, or the app isn't confident, it asks again and shows a background-noise hint. After two failed tries it switches that question to buttons.

## How results are decided

Fixed rules decide every result. No AI model is involved.

| Answers | Result |
|---|---|
| Blood in cough | Go to a health centre today |
| Cough for 2 weeks or more, or any two of fever, night sweats, weight loss, blood | Get a TB test soon |
| Anything else | No TB signal, visit if symptoms continue |

On the dashboard, a patient is red after 3 missed doses in a row or an urgent problem (yellow eyes, repeated vomiting). One or two missed doses, or any other flag, makes them amber. Everyone else is green.

## Files

```
docker-compose.yml   serves ./app with nginx on port 3000
app/index.html       the screens
app/styles.css       layout and styling
app/app.js           voice flows, speech parsing, rules, dashboard
```

## Limitations

- The app saves no audio. Browser speech recognition may send audio to the browser vendor's speech service, so a production version would need a speech service that has been reviewed for privacy.
- Speech quality depends on the device, browser, accent and background noise. Hindi voice output needs a Hindi voice installed on the device.
- Patients, testing centres and dashboard data are demo data. Demo updates are kept only in the browser (localStorage).
- This is a screening and follow-up aid, not a medical device.
