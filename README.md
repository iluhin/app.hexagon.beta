# Hexagon 2.0 beta

![Hexagon 2.0 beta cover with the Impulse mark and a mobile match](media/hexagon-2.0-beta.jpg)

Hexagon is a strategy game about taking over a hexagonal board. Clone a piece into a neighboring cell or jump two cells, then capture the opposing pieces around your landing spot. The player with more pieces when the match ends wins.

## Play the beta

[Play in your browser](https://iluhin.github.io/app.hexagon.beta/). Once the game has loaded, it can also reopen offline on supported browsers.

For a local copy, download `hexagon-2.0.0-beta.2-web.zip` from the [Hexagon 2.0 beta 2 pre-release](https://github.com/iluhin/app.hexagon.beta/releases/tag/v2.0.0-beta.2) and unpack it. In the directory containing `index.html`, start a local server with Python 3 and open `http://localhost:8080/` in your browser.

```sh
python -m http.server 8080
```

Play against the computer or share the device with a second player. The standalone preview uses local matches. For online matches, use the [stable edition](https://hexagon.iluh.in/).

## What’s new

- The Impulse design brings new artwork, redesigned boards and three themes.
- Liquid Glass refracts the scene behind buttons, mode tabs, settings segments, and switches. Devices without WebGL render those controls with a frosted surface.
- Choose Russian, English or Simplified Chinese in Settings.

<details>
<summary>Screenshots</summary>

![Desktop mode selection in the Plum theme](media/desktop-home.jpg)

![Glass language, theme, speed and toggle controls](media/desktop-settings.jpg)

<img src="media/mobile-game.jpg" width="320" alt="Local match on a phone">
<img src="media/mobile-settings.jpg" width="320" alt="Light glass controls on a phone">

</details>

## Send feedback

[Report a bug](https://github.com/iluhin/app.hexagon.beta/issues/new?template=bug_report.yml) or [browse existing reports](https://github.com/iluhin/app.hexagon.beta/issues). Include your browser, device, selected theme and language, and the steps that reproduce the issue.

The [Liquid Glass component](https://github.com/MuhammadaliMS/liquid-glass) is available under the [MIT license](docs/assets/vendor/LICENSE). Manrope is available under the [SIL Open Font License](docs/assets/fonts/OFL-Manrope.txt).
