# Hexagon 2.0 beta

![Hexagon 2.0 beta cover with the Impulse mark and a mobile match](media/hexagon-2.0-beta.jpg)

Hexagon is a strategy game about taking over a hexagonal board. Clone a piece into a neighboring cell or jump two cells, then capture the opposing pieces around your landing spot. The player with more pieces when the match ends wins.

## Play the beta

[Play Hexagon beta](https://hexagon.iluh.in/beta/). Start a local or online match, sign in to a beta profile, or open the beta leaderboard.

The [offline-capable browser mirror](https://iluhin.github.io/app.hexagon.beta/) runs local matches and links to the hosted beta for online play and profiles.

For a local copy, download `hexagon-2.0.0-beta.4-web.zip` from the [Hexagon 2.0 beta 4 pre-release](https://github.com/iluhin/app.hexagon.beta/releases/tag/v2.0.0-beta.4) and unpack it. In the directory containing `index.html`, start a local server with Python 3 and open `http://localhost:8080/` in your browser.

```sh
python -m http.server 8080
```

Beta profiles and leaderboard scores belong to the beta. The [stable edition](https://hexagon.iluh.in/) has its own profiles and ratings.

## What’s new

- The Impulse design brings new artwork, redesigned boards and three themes.
- The home screen alternates between the animated Impulse mark and a demo match, with a guide to cloning, jumping and capturing.
- Liquid Glass refracts the scene behind buttons, mode tabs, settings controls and the How to Play confirmation. Devices without WebGL render those controls with a frosted surface.
- Choose Russian, English or Simplified Chinese in Settings.

<details>
<summary>Screenshots</summary>

![Desktop mode selection in the Plum theme](media/desktop-home.jpg)

![Demo match on the home screen](media/hero-board.jpg)

![Glass confirmation button in How to Play](media/desktop-rules.jpg)

![Glass language, theme, speed and toggle controls](media/desktop-settings.jpg)

<img src="media/mobile-game.jpg" width="320" alt="Local match on a phone">
<img src="media/mobile-settings.jpg" width="320" alt="Light glass controls on a phone">

</details>

## Send feedback

[Report a bug](https://github.com/iluhin/app.hexagon.beta/issues/new?template=bug_report.yml) or [browse existing reports](https://github.com/iluhin/app.hexagon.beta/issues). Include your browser, device, selected theme and language, and the steps that reproduce the issue.

The [Liquid Glass component](https://github.com/MuhammadaliMS/liquid-glass) is available under the [MIT license](docs/assets/vendor/LICENSE). Manrope is available under the [SIL Open Font License](docs/assets/fonts/OFL-Manrope.txt).
