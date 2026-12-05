# Hexagon 2.0 beta

![Hexagon 2.0 beta cover with the Impulse mark and a mobile match](media/hexagon-2.0-beta.jpg)

Hexagon is a strategy game about taking over a hexagonal board. Clone a piece into a neighboring cell or jump two cells, then capture the opposing pieces around your landing spot. The player with more pieces when the match ends wins.

## Play the beta

[Play in your browser](https://iluhin.github.io/app.hexagon.beta/). Once the game has loaded, it can also reopen offline on supported browsers.

For a local copy, download `hexagon-2.0.0-beta.1-web.zip` from the [Hexagon 2.0 beta pre-release](https://github.com/iluhin/app.hexagon.beta/releases/tag/v2.0.0-beta.1) and unpack it. In the directory containing `index.html`, start a local server with Python 3 and open `http://localhost:8080/` in your browser.

```sh
python -m http.server 8080
```

Play against the computer or share the device with a second player. The standalone preview uses local matches. For online matches, use the [stable edition](https://hexagon.iluh.in/).

## What’s new

- The Impulse design brings new artwork, redesigned boards and three themes.
- Liquid Glass adds refraction to selected interface controls, with a frosted fallback on devices without WebGL.
- Choose Russian, English or Simplified Chinese in Settings.

<details>
<summary>Screenshots</summary>

![Desktop mode selection in the Plum theme](media/desktop-home.jpg)

<img src="media/mobile-game.jpg" width="320" alt="Local match on a phone">

</details>

## Send feedback

[Report a bug](https://github.com/iluhin/app.hexagon.beta/issues/new?template=bug_report.yml) or [browse existing reports](https://github.com/iluhin/app.hexagon.beta/issues). Include your browser, device, selected theme and language, and the steps that reproduce the issue.

The [Liquid Glass component](https://github.com/MuhammadaliMS/liquid-glass) is available under the [MIT license](docs/assets/vendor/LICENSE). Manrope is available under the [SIL Open Font License](docs/assets/fonts/OFL-Manrope.txt).
