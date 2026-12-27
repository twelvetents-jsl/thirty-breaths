# Thirty Breaths

A tea timer that counts your breaths instead of seconds. Pour, sit down and do nothing. Your tea is ready after thirty of your own breaths.

![A glass cup with a tea bag. Seven dots are filled in as breaths that were seen and three are dashed, for breaths that were guessed.](docs/done.png)

*These breaths were simulated, which is what the orange banner means.*

Green tea gets thirty breaths, black tea fifty. "Just a taste" is ten, for trying the app. Afterwards you can ask for a stronger or a weaker cup, which moves the number by a tenth.

## Run it

Install [Node.js](https://nodejs.org) 22.12 or later, then:

```sh
npm install
npm test
npm run simulate     # watch a cup steep on invented breaths
npm start            # count your own
```

Expect the install to take about 400 MB, since the SDK ships native files for all its platforms, and expect one more download (Electron) the first time you start. So far this app has only been run on Windows 11. The SDK itself also lists Apple silicon Macs and Linux (x64, arm64).

**To count your own breaths**

1. Register at the [Presage developer portal](https://physiology.presagetech.com/auth/register) and copy your API key.
2. Run `npm start` and open **Set up the camera**.
3. Paste the key, pick a camera, press **Save**. (A `SMARTSPECTRA_API_KEY` environment variable works too.)
4. Sit so that your face and upper chest are both in the picture, with the light in front of you. Give it about half a minute to find your breathing before you pour.

**To try it without a camera**, `npm run simulate` leaves the camera and the SDK alone. These keys change the pretend tea drinker:

| Key | What happens |
| --- | --- |
| F2 | leaves the table, or returns |
| F3 | talks |
| F4 | the signal drops for two seconds |
| F6 | pulse goes up |
| F7 | someone else sits down |
| F8 | jumps ahead 30 seconds |

## From chest to cup

| SDK signal | In the tea timer | Where |
| --- | --- | --- |
| `CHEST_BREATHING` | Each time your chest falls and rises again, that is one breath | [src/core/breath.js](src/core/breath.js) |
| `TALKING` | Talking spoils the chest reading, so no breath is counted from it | [src/app.js](src/app.js) |
| `BREATHING_RATE` | Shown beside the cup | [src/shell.js](src/shell.js) |

Tea goes on steeping when the camera loses you, so the count can't just stop. It goes on at your own last pace, and those breaths are drawn as dashed dots. At the end the app says how many it saw and how many it guessed. The rules are in [src/core/cup.js](src/core/cup.js).

Limits: thirty breaths is about two minutes at 14 a minute, but it is longer if you breathe slowly. That is the idea, and also why you shouldn't use this for anything where the time matters. The numbers for the teas are a starting point, not a recipe.

Without a camera you can press a button at each breath.

## Camera and data

You can make tea here without a camera, by pressing a button at each breath. If you choose the camera, you first confirm that you are 18 or over, because Presage limits its SDK to adults. The off button stays on screen the whole time. No sound is recorded.

| | Kept by this app | Sent to Presage (United States) |
| --- | --- | --- |
| Camera picture | No, only read on your computer | No |
| Breaths and other readings | In memory, until you stop | Yes, the measured numbers and session records |
| API key | Yes, encrypted by the operating system | Yes, to check it, with your IP address and hashed device identifiers |
| Name of your camera | Yes | Not by this app |

Anthropic's AI writes notes on the numbers for Presage. Thirty Breaths has no switch for that and does nothing with the notes. It does turn off the SDK's telemetry. For how long Presage keeps data, see its [privacy policy](https://presagetech.com/legal/privacy-policy).

This is a tea timer and not a medical device.

## Credits

- [Still Here](https://github.com/thek-piano-8265/still-here) (MIT): the starting point for the SDK, camera and signal-drawing code, adapted here.
- Claude: wrote most of the code.
- [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/): the typeface, SIL Open Font License.
- SmartSpectra SDK: under its own licence, included in its npm package.

Thirty Breaths is under the [MIT](LICENSE) licence.
