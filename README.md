# Thirty Breaths

A tea timer that counts your breaths instead of seconds. Pour, sit down and do nothing. Your tea is ready after thirty of your own breaths.

![A glass cup with a tea bag. Seven dots are filled in as breaths that were seen and three are dashed, for breaths that were guessed.](docs/done.png)

*The orange banner is there because the signals in this picture are simulated.*

Green tea gets thirty breaths, black tea fifty. "Just a taste" is ten, for trying the app. Afterwards you can ask for a stronger or a weaker cup, which moves the number by a tenth.
## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer. The SDK supports Windows x64, macOS on Apple silicon, and Linux on x64 and arm64. This app has only been run on Windows 11.

```sh
npm install
npm test
npm run simulate     # made-up signals: no camera and no API key needed
npm start            # live
```

`npm install` puts about 400 MB on disk, because the SDK package brings its native files for every platform. The first start downloads Electron as well.

For live signals, get an API key from the [Presage developer portal](https://physiology.presagetech.com/auth/register), run `npm start`, press **Set up the camera**, paste the key, choose a camera and press **Save**. Or put the key in the `SMARTSPECTRA_API_KEY` environment variable. Then sit facing the camera with even light on your face and your upper chest in the picture. Breathing takes the SDK about half a minute to find.

In simulate mode the banner names the keys: F2 walk away or come back, F3 talk, F4 lose the signal for two seconds, F6 raise the pulse, F7 bring in a second person, F8 skip 30 seconds. It never opens a camera and never loads the SDK.
## How it uses the SDK

| Signal | What it does | Code |
| --- | --- | --- |
| `CHEST_BREATHING` | Each time your chest falls and rises again, that is one breath | [src/core/breath.js](src/core/breath.js) |
| `TALKING` | Talking spoils the chest reading, so no breath is counted from it | [src/app.js](src/app.js) |
| `BREATHING_RATE` | Shown beside the cup | [src/shell.js](src/shell.js) |

Tea goes on steeping when the camera loses you, so the count can't just stop. It goes on at your own last pace, and those breaths are drawn as dashed dots. At the end the app says how many it saw and how many it guessed. The rules are in [src/core/cup.js](src/core/cup.js).

Limits: thirty breaths is about two minutes at 14 a minute, but it is longer if you breathe slowly. That is the idea, and also why you shouldn't use this for anything where the time matters. The numbers for the teas are a starting point, not a recipe.

Without a camera you can press a button at each breath.
## Camera and data

The camera stays off until you press "I'm 18 or over. Turn the camera on". Presage allows the SDK for adults only. "Turn the camera off" is always on screen, and the microphone is never used.

- **This app** saves two things: the API key, encrypted by the operating system, and the name of the chosen camera. Pictures and readings stay in memory and are dropped when you stop. SDK telemetry is switched off.
- **The SDK** reads the picture on your computer. It sends the measured numbers, session records and what it needs to check the key (IP address, hashed device identifiers) to Presage in the United States. Presage passes the numbers to Anthropic's AI, which writes notes about them. An app cannot turn that off. This one never shows or uses the notes. How long Presage keeps things is in its [privacy policy](https://presagetech.com/legal/privacy-policy).

These are wellness readings, not medical ones.
## Credits

The code that starts the SDK, opens the camera and draws the readings began as part of [Still Here](https://github.com/thek-piano-8265/still-here) (MIT) and was changed for this app. Most of the code was written with Claude. The typeface is [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), under the SIL Open Font License. The SmartSpectra SDK has its own licence, in its npm package.

[MIT](LICENSE)