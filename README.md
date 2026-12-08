# Hexagon 2.0 beta

> **Hexagon 2.0 is out.** This beta became the stable release on December 8, 2026 —
> with the Impulse design, Liquid Glass on by default, a new Lavender theme, room
> numbers for friend games, app shortcuts and home-screen widgets.
> [Play Hexagon](https://hexagon.iluh.in/) ·
> [Download for Android and Windows](https://hexagon.iluh.in/download) ·
> [Release notes](https://github.com/iluhin/app.hexagon/releases/tag/v2.0.0).
> Thank you for testing! The hosted beta below stays available for future experiments.

![Hexagon 2.0 beta cover with the Impulse mark and a mobile match](media/hexagon-2.0-beta.jpg)

Hexagon is a strategy game about taking over a hexagonal board. Clone a piece into a neighboring cell or jump two cells, then capture the opposing pieces around your landing spot. The player with more pieces when the match ends wins.

## Play the beta

[Play Hexagon beta](https://hexagon.iluh.in/beta/). Start a local or online match, sign in to a beta profile, or open the beta leaderboard.

The [offline-capable browser mirror](https://iluhin.github.io/app.hexagon.beta/) runs local matches and links to the hosted beta for online play and profiles.

For a local copy, download `hexagon-2.0.0-beta.10-web.zip` from the [Hexagon 2.0 beta 10 pre-release](https://github.com/iluhin/app.hexagon.beta/releases/tag/v2.0.0-beta.10) and unpack it. In the directory containing `index.html`, start a local server with Python 3 and open `http://localhost:8080/` in your browser.

```sh
python -m http.server 8080
```

Beta profiles and leaderboard scores belong to the beta. The [stable edition](https://hexagon.iluh.in/) has its own profiles and ratings.

## What’s new

- The Impulse design brings new artwork, redesigned boards and three themes.
- The home screen alternates between the animated Impulse mark and a demo match, with a guide to cloning, jumping and capturing.
- Enable Liquid Glass in Settings to add refraction to buttons, tabs, switches and the How to Play confirmation. Your theme and Glass preference are saved separately. Devices without WebGL use a frosted surface when the effect is enabled.
- Choose Russian, English or Simplified Chinese in Settings.

<details>
<summary>Screenshots</summary>

![Desktop mode selection in the Plum theme](media/desktop-home.jpg)

![Demo match on the home screen](media/hero-board.jpg)

![Glass confirmation button in How to Play](media/desktop-rules.jpg)

![Light theme and the separate Liquid Glass switch](media/desktop-settings.jpg)

<img src="media/mobile-game.jpg" width="320" alt="Local match on a phone">

</details>

## Send feedback

[Report a bug](https://github.com/iluhin/app.hexagon.beta/issues/new?template=bug_report.yml) or [browse existing reports](https://github.com/iluhin/app.hexagon.beta/issues). Include your browser, device, selected theme and language, and the steps that reproduce the issue.

The [Liquid Glass component](https://github.com/MuhammadaliMS/liquid-glass) is available under the [MIT license](docs/assets/vendor/LICENSE). The font licenses are available for [Manrope](docs/assets/fonts/OFL-Manrope.txt) and [Unbounded](docs/assets/fonts/OFL-Unbounded.txt).
