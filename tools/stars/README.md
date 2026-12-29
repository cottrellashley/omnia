# The stars of the night sky

`stars.py` writes `content/cosmos/night-sky.json`: 5,061 stars that an eye sees from the Earth, each where it stands and with its own way through space. It needs Python and nothing else.

**The stars** are those of the Yale Bright Star Catalogue (D. Hoffleit and W. H. Warren Jr., 5th revised edition, 1991) down to magnitude 6.0. The package [Hoshi Stars](https://www.npmjs.com/package/@johnmorrisdotca/hoshi-stars) 1.4.2 of John Morris holds them (MIT), together with the parallaxes of the Yale General Catalogue (W. F. van Altena, J. T. Lee and E. D. Hoffleit, 1995) and with the distances of Betelgeuse, Rigel, Polaris and Antares from four papers. Nothing of the package is run. The script reads two of its files as words.

```
npm pack @johnmorrisdotca/hoshi-stars@1.4.2
python tools/stars/stars.py johnmorrisdotca-hoshi-stars-1.4.2.tgz content/cosmos/night-sky.json
```

**A row of the recipe** has eight numbers: the place in metres along the three axes of the nearest stars, the way across the sky along the same axes in metres a second, all the light that an eye would see in watts, and the colour as a temperature in kelvin. The place is that of noon on 1 January 2000.

| What | How it is known |
|---|---|
| Where it stands in the sky, how it moves across, how bright it is, its colour | Measured, star by star |
| How far off it is | Worked out from its parallax, its sort and its way across. The run says how far the sorts can be trusted. Two in three come out between two thirds and one and a half times as far off as they are |
| All its light, and how fast it goes in metres a second | Follow from how bright it is, how it moves and how far off it is. So the sky over the Earth is right even where a distance is not |
| How fast it comes nearer or goes away | Not told by the catalogue, and left out |

How bright a star of each sort is comes from T. Schmidt-Kaler (1982), as [Valter Arnò](https://xoomer.virgilio.it/waphil/Sk.htm) lists it, read on 29 December 2026.

**The rules of this script are a source of their own in the recipe,** with a version, as [D-0240](../../docs/decisions/0240-rules-have-a-name-and-a-version.md) asks. The rows come from them, because each holds a distance that was worked out. Whoever changes what the script gives raises the version.

Left out are the 18 stars that are things of their own in `content/cosmos/nearest-stars.yaml`, and T Coronae Borealis, which the catalogue lists as bright as it was in an outburst.

## The licence of Hoshi Stars

The recipe holds facts out of that package, so its notice stands here:

> MIT License
>
> Copyright (c) 2026 John Morris
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
