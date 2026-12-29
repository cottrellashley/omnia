# Contributing

[AGENTS.md](AGENTS.md) holds the rules of this repository, for a person as much as for an agent. Read it first.

You need Git, and Node 22.18 or later in a version with long-term support. Then, once in each copy of the repository:

```
npm ci
```

## The one command

```
npm run verify
```

It runs every check and prints one line for each. A line that says `FAIL` is followed by what is wrong, where, and what to do. A change is ready when every line says `ok` on a clean copy.

GitHub runs the same command on every pull request, and on `main`. There it is split into ten shares, each on a machine of its own, so its answer comes after the longest of them. `npm run verify brain` runs one share alone, and `tools/verify/shares.ts` says what is in each. A pull request leaves some shares to `main`: that of the pages a person gets where it touches none of those, and those of the cook, of the brain and of what is drawn where it changes nothing that their tests rest on. Their machines then say so and are green. `tools/verify/left-to-main.ts` holds the list ([D-0014](docs/decisions/0014-the-one-command.md)).

These commands help on the way.

| Command | Does |
|---|---|
| `npm test -- tests/cook` | Runs the tests of one folder or one file, and gives each as long as the one command does |
| `npm run fix` | Lays the code out again, and mends the mistakes that a tool can mend safely |
| `npm run tables` | Makes the files that code reads again, from the tables of limits, gates and folders in `docs/` |
| `npm run approve` | Draws every photograph again, and makes it the last picture on purpose. "The photographs" below says when |
| `npm run check -- tests/worlds/one` | Reads the recipes of a world, and says what is wrong with them and on which line. Name any folder of recipes |
| `npm run cook -- tests/worlds/one` | Turns those recipes into pages, proves that every date and every width has something to show, and says what it took. The pages lie in `cooked/`, which is not kept in the repository. A second cook makes only what has changed |
| `npm run pack -- content/cosmos <recipes>` | Cooks a [pack](#a-whole-city-in-a-pack) out of the whole recipe of a ground, and proves the world with it |
| `npm run prove -- tests/worlds/one` | Cooks a world and draws each crossing in it: from the mark of a body to its globe, going in and at every date, and from there down to each piece of ground. It says what jumps, and writes a picture of it into `cooked/`. Add the id of a thing to prove that one alone. It takes minutes, and a second run draws only what has changed ([D-0034](docs/decisions/0034-how-a-crossing-is-proved.md)) |
| `npm run faces -- mars pluto` | Draws things out of the world in `dist/`, each from the side that its lamp lights: before any tile of its map is here, with all of them, and eight times the difference. The pictures lie in `cooked/faces/` |
| `npm run journey -- <recipes> <survey> apps/omnia/matter` | Cooks a [local journey](#from-a-survey-to-a-material) with its survey and materials |
| `npm run visit -- <name> [port]` | Builds and serves a local copy of the app with that release |
| `npm run pages` | Serves the pages of the repository to your own browser, on your own graphics chip. The lit ball is then at `http://127.0.0.1:5173/tests/gpu/ball/index.html`, and the rig at `http://127.0.0.1:5173/apps/rig/index.html` |
| `npm run build` | Builds the pages that are published into `dist/`, and cooks the worlds beside them, as the host does at every merge into `main`: our own universe out of `content/cosmos`, as soon as it is there, and both tiny worlds. If one of them cannot be cooked, the build says why and goes on with the others. Without our own universe it builds nothing, so the page that is online stays as it is |
| `npm run ride` | Takes Omnia from the whole universe to a wall in your own Chrome, and says where it is slow. [slowest.md](docs/slowest.md) tells how to read it |
| `npm run look -- cooked/cosmos <a file with places>` | Draws any places on any days at any widths out of a world that you have cooked, on the software chip and with the sun at a good height. It gives the link to each view, and says what ground the engine made there. With `--words` it draws nothing. `tools/prove/look.ts` says how the file with places is written |
| `npm run film -- --from 2.2e7 --to 1` | Draws the way between two widths picture by picture in your own Chrome, and names each place where one picture does not go over evenly into the next. [handovers.md](docs/handovers.md) tells how to read it |
| `npm run stills -- tests/worlds/one "width=1e9"` | Cooks a world and draws views of it into pictures, on the software chip and without building the page. Each view is a link, as it stands behind the # of the page, and what it leaves out is as in the first view of the world. A JSON file may hold many links by name. `--size 960x640` says how large, and `--into` where to |
| `npm run way -- water --state frozen` | Draws the way from a surface down into a material picture by picture on the software chip, and lays the pictures on a sheet in `film/way`. It cooks no world, so it shows a change to a recipe in `content/matter` within a minute. `--from 1e-3 --to 1e-6 --each 2` gives the widths in metres and how many pictures there are for each halving. With 6 it also names each place where something comes or goes at once. `--faces=0,-1,0` stands the surface up as a wall that faces south, and `--side=20,60 --beat 3` turn the view and let what moves go on |
| `npm run numbers -- <file>` | Reads a file of numbers from the rig, and says which limits it holds and which it misses |
| `npm run merge -- 105 --wait` | Merges pull request 105 into `main` as soon as its turn has come. "Merging" below says when that is. With `--look` in place of `--wait` it only says so, and merges nothing |
| `node tools/film/play.ts <plan.json>` | Does on the page what a hand does, such as turning the wheel or letting time run, and keeps pictures of what comes. `tools/film/plans` has two plans, and `tools/film/steps.ts` says what one can hold. With `--software` it opens no window, and draws on the software chip |
| `node tools/verify/quick.ts` | Runs every check of the one command that takes no test and draws nothing, in a quarter of a minute |

A file of tests is named like `tests/oracles/pin.test.ts`, and one that draws like `tests/gpu/ball.chip.test.ts`. Under any other name its tests would never run, so the command refuses it. It also refuses a test that is skipped or still to be written.

A file of tests that times something is named like `tests/brain/speed.test.ts`. It runs after the others, with nothing beside it. The files that draw run one after another in one process. A new one in `tests/draw` takes its browser from `tests/draw/kept.ts`. Then it finds the page that draws with everything built already, and that saves about 20 s.

A new check comes with a planted fault in `tests/verify/planted-faults.test.ts`, which proves that the check still catches it. Where the check only reads, that fault shares one copy of the repository with the others, so it needs files that no other one has. What is sound and could be taken for a fault goes into the first copy there, which has to pass.

## Merging

Many pull requests are open at once, and each one that goes in can make others clash. One that is green goes in at once. Where two that are green clash, the larger goes first, because it takes the longest to join again.

```
npm run merge -- 105 --wait
```

This merges pull request 105 once nothing stands in its way, and says until then what it waits for.

1. It joins `main` without a clash, all its checks are green, and its types fit those of `main` as it is now.
2. No larger pull request that would clash with it is green as well. The larger one is the one that changes more lines. It goes first for 10 minutes after its checks have ended.

One whose checks still run keeps nobody waiting, and neither does a draft. While you wait, push nothing small to it, because each push starts its checks again. The command reads GitHub with `gh`, which has to be signed in ([D-0058](docs/decisions/0058-the-larger-one-goes-first.md)).

## The software chip

The last two checks draw pictures, on a machine that need have no graphics chip. They start one pinned version of Chrome, which imitates a chip in software. The first run fetches that Chrome from Google's public store, about 130 MB, and keeps it in `.cache/omnia` in your home folder. Nothing else has to be installed on a Mac, on Windows, or on a Linux that already runs Chrome.

If no software chip starts, both checks fail and say so in one loud line, with the reason. The usual ones are these.

- The browser could not be fetched. The machine must reach `storage.googleapis.com`.
- Chrome started and offered no chip. This has been seen to work on 64-bit Linux and Apple silicon Macs. On another system, trust the run on GitHub.

GitHub draws the same pictures on every pull request, so its answer is there even when your machine cannot give one.

**This chip does work that a real one does not.** It works out both sides of every `if`, for every pixel, and it goes through the body of a loop once more than the loop counts. So a shader that is quick on a laptop can make the tests slow. Leave out what a picture never needs with an `override`, which is settled when the shader is built. And let a loop end at its last turn, with `if next + 1 == many { break; }` at the foot of its body. Building all shaders of a page takes about half a minute there, so draw all pictures of a test on one page.

## The photographs

`tests/photographs/list.ts` is a list of views. The check called `photographs` runs `tests/photographs/photographs.chip.test.ts`, which draws each of them on the software chip, at 320 x 180, and holds it against its last picture. Every pixel has to be the same, to the last bit. So a change that alters a picture cannot pass until somebody approves it.

**When a picture differs,** the check says where, by how much and in how many pixels. It leaves the last picture, the new one and the difference side by side in `tests/photographs/altered`, which git ignores. When this happens on GitHub, the page of the run keeps that folder under the name `altered-photographs`.

1. Look at it. If the change was not meant, find what caused it, and put that right.
2. If it was meant, run `npm run approve`. It replaces the last picture, and leaves the old one and the new one side by side in the same folder.
3. Commit the new picture. Say in the pull request why it changed. GitHub shows the old one and the new one under "Files changed".

**To add a view,** write an entry in the list: a name, the page that draws it, what that page is told, and why the view is there. What the page is told is a view and a window, and nothing else. The page sets `globalThis.photograph`, as `tests/photographs/ball/page.ts` does. Then run `npm run approve`, look at the picture that it makes, and commit that too.

**A stack is what draws a picture:** the browser, the chip, the system and the sort of processor. Two stacks may round a colour differently, so each has a folder of last pictures, and is never held against another. There are pictures for `software-chip-linux-x64`, which GitHub uses, and `software-chip-darwin-arm64`. On any other stack the check fails, and says that it had nothing to compare with. `npm run approve` makes the pictures that are missing. Run it there on a clean copy of `main` first, so that your change is held against what stood before it.

## Recipes

The two tiny worlds in `tests/worlds` are made of recipes, and show each sort of record in use. `tests/contract/bad` holds the wrong ones. Each stands under a comment that says what is wrong with it, and the message that it must get is written at the end of the line at fault. A new rule for recipes comes with such an example.

Recipes that several worlds share lie in a folder of their own. A world names such a folder in the recipe of its release, by the way to it from the top of the repository: `with: [content/matter]`. Everything that reads the recipes of the world then reads those beside them, as if they lay in its own folder. So no two of them may describe the same thing or the same material.

Each source has a `credit`, which the page lists with all the others. Some makers ask for more, and want to be named on the picture itself. Write those words as `on picture`, beside the credit. The page shows them in its corner.

The `evidence` of a ground says how sure all of its buildings and all of its cover are. One building, or one shape of a layer, may differ from that: give it a `sure` of its own, as in `sure: example` for a house that a rule has put there. See [D-0181](docs/decisions/0181-how-sure-one-building-is.md).

## The real map of a planet

`tools/bodies` turns the open maps of whole planets and moons into recipes. It gives each the colours that an eye would see, and lays it out in sheets, as the recipe of a [map with a picture](docs/decisions/0172-the-ground-as-seen-from-above.md) wants them. It is written in Python. The top of `tools/bodies/bodies.py` says what it needs, and where the raw maps lie.

```
python tools/bodies/bodies.py /path/to/raw content/cosmos mars --look /path/for/small/pictures
npm run fold -- content/cosmos
```

The second command folds every drawn sheet of a world into one file that is about a tenth as heavy, and writes its name into the recipe. A sheet may have `times` as well, a third PNG that says [how the ground changes with the date](docs/decisions/0076-the-ground-follows-the-date.md). It is folded into a file of its own, so a sheet that lies there folded can be given one without being drawn again. Commit those. The drawn PNG files stay on your machine, and git leaves them out. Each map stays in the history of the repository for good, so look at it from near and far before you commit it. `python tools/bodies/test_bodies.py` tests the tool, and the one command does not.

To change a map that is folded already, you need none of the raw data. `npm run unfold -- content/cosmos 6 7` lays the sheets of levels 6 and 7 out as pictures again, each beside its folded file. Change them with any tool, have the recipe name them in the place of the folded files (`tools/earth/name_drawn.py` does it), and fold them once more. A little sharpness goes each time. [`tools/earth/README.md`](tools/earth/README.md) says what each number of a sheet means, and how the map of the Earth was made.

## A real place out of open map data

`tools/gather` turns the open map data of a place into recipes: how high its ground lies, what covers it, and its buildings. It is written in Python and names no place. The top of `tools/gather/gather.py` says how to run it, and what the folder with the raw files has to hold. It works on one square of the place after another, and writes a file for each into the folder `ground`. So a whole city needs no more memory than its fullest squares, and `--square` says how wide they are. Where a survey has measured the bare ground of the place, `tools/gather/bare.py` makes the grid of its heights out of that. Heights that a satellite measured are those of the roofs, and give a town hills where its towers stand. `python tools/gather/test_gather.py` tests it. The one command does not, because it would need more to be set up.

It also says where the trees, cars, lamps, boats and people of the place are. These are the `crowds` of its ground. Each tree has a place of its own, and all the others are laid out by rule along streets and shores. To find the trees by their crowns, put `chm.npz` beside `place.json`: a grid `a` with the height of whatever grows, in metres, over the box of the place, its first row in the north. Without it the ground has only the trees that the map knows. Put `crowns.json` beside it, with the `title`, the `licence` and the `credit` of that grid, and the release names them. Run `python tools/gather/gather.py /path/to/raw /path/to/recipes --only crowds` to put new crowds beside a ground that is there already. Nothing else in it changes, and the release gets the source of the crowns where it lacks it. With `--since` a town begins in an earlier year. Then its cars, its lamps and the engines of its boats come in the years in which they came to towns of its kind. Crowds are laid out for the whole place at once, and that takes more memory than all the rest. `--without crowds` leaves them out.

`tools/gather/ages.py` tells who went there before. It takes the recipe of a town with the years of its streets and houses, its crowds of today, and a page of facts, and writes the crowds of every date: people in the clothes of their time, horses, carts, coaches, cars on rails, the first cars, lamps with a flame, and ships at the piers. How many went along a street follows from how many people lived round it at that date. The facts give those numbers for each part of the town, the lines of ferries and of cars on rails with their years, and the woods. `python tools/gather/test_ages.py` tests it.

**The raw data stay out of the repository.** The recipes that are made out of them go in where the makers of the data allow it. Each place then has a folder of its own under `content/`, with its sources, and with a page that says under which terms the map is free to take. [`content/new-york`](content/new-york/README.md) is the first ([D-0210](docs/decisions/0210-a-map-that-is-free-to-take.md)).

**A landmark is told by hand.** A map knows the outline of a famous building, and seldom its stone, its spire or its colours. So write it into a recipe of its own beside the map. [`content/new-york/landmarks.yaml`](content/new-york/landmarks.yaml) shows the form ([D-0225](docs/decisions/0225-a-landmark-is-built-of-solids.md)):

1. Begin with `more ground` and the id of the town. Give the styles that it needs, and say in `evidence` where it is known from. Where a wall or a roof is made of something else than most that look like it, give its colour in the style. Then whoever goes on into it comes to what it is made of ([D-0226](docs/decisions/0226-what-a-colour-tells.md)).
2. Build it out of pieces that stand on each other. `from` says where one begins and `height` where its walls end, both in metres over the ground. A piece may reach a little into the one below, so that no gap shows. For a round piece give its middle, its width and its corners in `foot`, in the place of `outline`.
3. For what draws in on its way up, take a roof of the shape `cut`, one on the other.
4. Draw a line under `clears` round what the map has there. Whatever has its middle inside goes, for as long as your landmark stands.
5. A wall with windows that begins on the ground and is higher than 7 m has shops at its foot. Where none belong, put a plinth of a plain look under it, and let the wall begin a little below the top of that.

Then look at it from 60 m wide and from 700 m, and add its height to `tests/content/landmarks.test.ts`.

### A whole city in a pack

A city may be too large for the repository and for the build of the page. Its pages are then made beforehand, and a build fetches them ([D-0157](docs/decisions/0157-a-whole-city-comes-in-a-pack.md)). A smaller piece of the city stays in `content/`, for a build that finds no pack that fits.

1. **Say where the packs lie.** Put a file that ends in `.pack` beside the smaller piece. [`content/new-york/town.pack`](content/new-york/town.pack) shows its form.
2. **Gather the whole city** into a folder outside the repository. Leave in it only what is about that ground: `ground.json`, the folder `ground`, and any thing or source that has to come with it. If the middle of the ground is another than that of the smaller piece, the thing that it is the ground of has to come too, with its new place.
3. **Cook the pack** on the newest `main`, with `npm run pack -- content/cosmos /path/to/city`. It ends with the folder of the pack and the address where a build looks for it. What the long steps gave stays in `cooked/steps`, so a second pack raises only the houses near a change. The folder may be deleted at any time.
4. **Put the pack there,** as one file. `tar -czf <key>.tar.gz -C cooked/packs/<key> .` makes it. The file `README.txt` in it has the terms and the credits, and they go into the notes of the release too.
5. **Write its key into the file that points to the packs,** as `the one made last`. From then on a test fails when a change needs a new pack.

Build the page again after that. Its log says `comes out of the pack` where all went well, and `NO PACK.` with the reason where the page shows the smaller piece. A change to how a town is cooked changes the key. Then the city needs a new pack, and `tests/content/packs.test.ts` says so before the change goes in. Either undo what changes the pages of a town, or let several such changes go in together with one new pack.

### When buildings change

Without dates, every building lasts as long as the town. To give buildings their own dates, put `building-years.json` beside `place.json`. Here a hall gives way to flats on the same plot. Both outlines must be in `building.parquet`, each with its own `id`. Each part in `building_part.parquet` takes its dates from its `building_id`.

```json
{
  "observed": 2020,
  "source": {
    "title": "Town register",
    "licence": "Made up for this example",
    "credit": "Town clerk"
  },
  "years": [
    { "id": "hall", "start": 1880, "end": 1970 },
    { "id": "flats", "start": 1970 }
  ]
}
```

Use a distinct text id for each lifetime. A year means its middle, with half a year of doubt. At the middle of 1970 the flats are there and the hall is gone. Give years whose middle has passed. A missing end carries through to the present. In a dated import, a missing start or a building absent from the list first appears at `observed`. That is the year of the survey, which can differ from the year of the satellite picture.

Set `--since` to the first year to show. Otherwise the town starts in the year of the picture. The importer cuts the dates to the town and counts ids with no match in the cut. Check that count against the area of the register.

```sh
python tools/gather/gather.py /path/to/raw /path/to/recipes --across 900 --apart 20 --since 1800
npm run check -- /path/to/recipes
npm run cook -- /path/to/recipes
```

Only buildings change here. The streets, heights and water are one map for all dates. An empty plot means there is no building in the supplied records at that date. See [D-0106](docs/decisions/0106-years-on-the-map.md).

### From a survey to a material

This local trial needs three inputs. Keep the map, its recipes, the survey and the cooked release out of Git. The public build ships only what lies in `content/`, and the two tiny worlds.

1. **Recipes.** Give one town on a body, with a ground, building styles and a register of years as above. Use a Gregorian calendar. Choose a release name of letters, digits, underscores or hyphens. Here the release is called `sample`.
2. **Survey.** Give north-up images in longitude and latitude, from the whole globe down to the town. Put `manifest.json` beside them. Give the centre of the town as longitude then latitude, each image's bounds in degrees, its width (`span`) in metres and its credit. Use local filenames ending in `.jpg`, `.jpeg`, `.png` or `.webp`. This example shows the order and fields for a made-up town on the equator. Add intermediate levels so each closer image can take over while the previous one is still sharp.

```json
{
  "projection": "EPSG:4326",
  "center": [0, 0],
  "levels": [
    { "file": "globe.jpg", "west": -180, "south": -90, "east": 180, "north": 90, "span": 40030000, "credit": "Example globe" },
    { "file": "town.jpg", "west": -0.01, "south": -0.01, "east": 0.01, "north": 0.01, "span": 2224, "credit": "Example aerial survey" }
  ]
}
```

3. **Materials.** Use wall and roof looks from `kit/looks`. In this trial each wall look names one material throughout the town, and the same holds for each roof look. Give each material a file under its name, such as [`brick.json`](apps/omnia/matter/brick.json). Its colours and layers describe a typical surface. Each layer gives the width of a patch in metres, largest first. The command copies only the materials named by the styles.

**Optional world tiles.** Put `planet.json` beside `manifest.json`. This example uses only the disk level. The addresses are placeholders.

```json
{
  "local": 5,
  "finest": 5,
  "tiles": "https://example.invalid/tiles/",
  "credit": "Example survey, made for this trial",
  "credits": [{ "name": "Survey", "url": "https://example.org" }]
}
```

Give all 32 rows and 64 columns of level 5 in `globe/<row>/<column>.jpg` under the survey folder. Each tile has 256 × 256 pixels in longitude and latitude. Count from zero at the north-west corner. For finer imagery, give a browser-readable HTTPS prefix ending in `/`. The app appends `<level>/<row>/<column>.jpg` up to `finest` (at most 15). Each level doubles both counts. The service learns which tiles you request. Use `credit` for full attribution and the optional `credits` for links.

The Earth trial keeps the NASA base on disk and requests finer tiles by WMTS through level 13. These use Sentinel-2 cloudless by EOX IT Services GmbH (modified Copernicus Sentinel data from 2016 and 2017, CC BY 4.0). The app adjusts the colours. Missing tiles leave coarser imagery in view.

The hosted EOX tiles in the private trial use the provider's [non-commercial service](https://www.eox.at/2025/03/sentinel-2-cloudless-2024/#license). Check service terms before distributing a release. The app sends the addresses of visible tiles to the configured provider.

**Optional cloud cover.** A global `clouds.jpg` can carry cloud opacity from black to white. Give its source and credit in `clouds.json`. The view from orbit uses the same composite at each date.

**Optional coasts.** Put `land.json` with `{"span":50000,"credit":"Example sources for both masks"}` beside the survey. Supply both `land.png` covering the globe in longitude and latitude and `harbour.png` covering a square centred on the town. Use north up, white for land and black for water. The span gives the side of the local square in metres. These give the modern coast. The [dated survey](#dated-city-and-aerial-views) can supply earlier shores. Without the masks the app estimates water from colour.

**Optional roads seen from above.** Where local data allows, give `avenues.json` with `{"span":50000,"credit":"Example road map"}` and a matching `avenues.png`. Use a north-up square centred on the town, with the span in metres. Brighter greys mark stronger roads. This pattern serves the illustrated styles at aerial scale.

**Optional street reference.** Beside the survey put `streets.json` with `{"span":2400,"credit":"Example street plan"}` and a north-up `streets.png` centred on the town. The span is in metres. Red marks streets, green marks pavements and blue marks paint. This image describes the present street layout. A dated survey can change which streets are visible.

```sh
npm run journey -- /path/to/recipes /path/to/survey apps/omnia/matter
npm run visit -- sample
```

Open `http://127.0.0.1:41877/omnia/?journey=sample` in Chrome with WebGL 2 and worker support. To use another port, give its number after `sample`. Run the first command again when the inputs change, then restart the second.

**Try the same date two ways.** Drag the globe, zoom over another region and set a year. Use the marker or the return button, then choose Buildings. Open Engine and read the count at that year and scale. Move the slider away and back. Once settled, the count should agree. Click a wall or roof and choose Material. Reload and check the same asset appears. The automated trial runs on both tiny worlds with `npm test -- tests/omnia/journey.chip.test.ts`. See [D-0107](docs/decisions/0107-from-survey-to-material.md).

### Choose a theme

**On the page of the engine** open **Settings**, and choose under **Theme**: Ink and colour (`ink`), Survey (`survey`), Sunbeam (`sunbeam`), Diorama (`diorama`) or Nocturne (`nocturne`). The next picture is drawn in it. **Copy the link** writes the theme behind the view, as `&style=<id>`. Without a theme in the link or a saved choice the page opens in Ink and colour.

To add a theme, add its name to `contract/theme.ts`, a row of numbers to `kit/looks/themes.ts`, and its words to `apps/omnia/words.ts`. `kit/looks/themes.ts` says what each number is for. `npm test -- tests/kit/drawn.chip.test.ts` then says whether all holds that must hold for every theme.

**In a prepared journey** open **Settings > Theme**. Choose Survey (`survey`), Ink & wash (`ink`), Sunbeam (`sunbeam`), Diorama (`diorama`) or Nocturne (`nocturne`). The theme applies across the whole journey. Choose **Aerial** between City and Buildings for a closer look at the street pattern.

Choosing a theme in Settings saves it in that browser for the same origin (scheme, host and port). A link with `#style=<id>` takes precedence when opened. For example, `http://127.0.0.1:41877/omnia/?journey=sample#style=ink` opens Ink & wash and leaves your saved preference intact. Older links keep the theme previously shown on the right. Without a valid link theme or saved choice, the journey opens in Sunbeam.

### Dated City and Aerial views

The local journey can show the same building through time from above and at street scale. The town needs one patch with at least one cooked page of stays. The build finds their names in the cook's record. Keep those buildings out of the surrounding roof map. The [worker](docs/decisions/0109-the-city-through-time.md) sends the app their outlines from the packed records and makes faces when the eye comes close.

To enable the dated survey, add `growth.json` to the survey folder before running `npm run journey`. Include the roads seen from above, and supply each layer below as a PNG with a JSON file of the same name. Use north-up squares centred on the town. Give each JSON file a positive `span` in metres, `center` as longitude then latitude, and a `credit`. The growth, road and crossing maps must cover the same square. Roof and river maps may have smaller extents. Use linear 8-bit channels. Keep the integer years intact when resizing or serving the files.

| Layer | What to supply |
|---|---|
| `growth` | Give the integer years `first` and `last`, with `first` earlier. In red, 0 means no urban growth, 1 means the first year and 255 the last. Intermediate values divide that range evenly. Green and blue give the present shares of built land and tree cover from 0 to 255. |
| `spans` | Give an integer `offset` in years. A greyscale value of 0 leaves the road under the ordinary growth rule. A positive value plus the offset gives the opening year of a crossing. Cover the whole width of that crossing on the road map. |
| `roofs` | Use red times 256 plus green for the first year. For an unknown start use the year of observation. Blue from 1 to 255 gives a stable tone. Use zero in all three channels off the roofs. The centre may also be given in `meta.center`. An optional `cut` reserves the rectangle covered by packed plans. Give west, south, east and north in metres, centred on the town. |
| `rivers` (optional) | Each channel gives land cover from 0 for water to 255 for land. Red is the modern shore, green the early estimate and blue the intermediate estimate. The artist chooses these shapes. The renderer blends them during the growth interval. |

**Optional harbour.** A separate `harbour.json` gives examples of shipping routes and working waterfronts. Keep `harbour.png` for the modern coast if you use the optional coast masks. In the JSON, positions are pairs of east and north offsets in metres from the town centre. Each route follows a `line` of at least two points. The number of boats increases from `since` up to `density`. Each port places up to `count` piers along the segment between `from` and `to`. The vector `out` points toward the water. Give a reference `length` in metres. Piers appear in stages beginning at `since` and disappear at `until`. A given year always produces the same traffic. Here is a made-up example.

```json
{
  "credit": "Example harbour",
  "routes": [{ "line": [[-800, -400], [-720, 470]], "since": 1800, "density": 3 }],
  "ports": [
    { "from": [-550, -200], "to": [-550, 300], "out": [-1, 0], "length": 80, "count": 4, "since": 1810, "until": 1970 }
  ]
}
```

**Try the local New York release.** Choose **City**, open **Engine** and set 1900. Once the six building pages arrive, **2D plans** shows 238 footprints. Move to **Aerial** and try 2026, when the count is 374. Return to 1900 and check the count again. The count covers only the packed sample. The outer roofs appear in the picture without entering the count. Choose **Buildings** to see faces at that same date. An early year with few records is a good way to check what remains unknown.

The optional files and the local New York release stay outside Git. The public tests use small made-up inputs. Run `npm test -- tests/act/preload.test.ts tests/omnia/journey.chip.test.ts` for the two passes over a page and the return to the same year.

## The past of a place

`tools/past` works out what stood in a region before today. It reads the map of today, whatever facts have a date, and a way of building. It writes a list of all that ever stood there, each thing with its years. The rules, and how far to trust them, are in [D-0182](docs/decisions/0182-what-stood-here-before.md).

```sh
node tools/past/work-out.ts /path/to/facts /path/to/way-of-building.json /path/to/answer
```

Every place is given in metres to the east and to the north of the middle of the region, and every date as the number of a year. 1911.5 is the middle of 1911.

| In the folder of facts | What it holds |
|---|---|
| `region.json` | A `name`, a `box` as west, south, east and north, how wide a `square` of the work is, and which year `today` is. Then lists: `lands` with their `people` by year, `towns` with the year each began, `water`, `open` ground such as parks, and ground that was `made`. Then `shores` where ships lay, what is `lost` and known by name, `fires` and `clearings`. A list may be empty, except those of lands and towns |
| `ways.json` | The streets of today, in stretches of 300 m or less, each with an `id`, a `sort`, a `line`, and the year it was `opened` where that is known |
| `squares/<column>_<row>.json` | The `buildings` of one square, each with an `id`, a `ring`, a `height`, and the years between which it was `built` where they are known. A building is in the square that its middle lies in. An empty square needs no file |

`tools/past/facts.ts` holds each field with its meaning, and `tools/past/habits.ts` does the same for a way of building. The tool says in plain words what is wrong with a file, and where.

**The answer** has a file for each square: the year of every building of today, and the houses that are gone. `region.json` beside them holds the name and the version of the rules, the streets with their years, the old roads and the piers. The sheets of numbers say, for each cell of 10 or 25 metres, when it was settled, cleared or filled.

**The rules have a version** ([D-0240](docs/decisions/0240-rules-have-a-name-and-a-version.md)). Copy it into the source that your recipe keeps for what they worked out. If you change the rules so that something else comes out, a test tells you to raise it.

A region with 1.2 million buildings of today and 430,000 that are gone took three minutes on four processors. Neither the facts of a real place nor its answer go into the repository, for the same reason as above.

## The pages of the tiny worlds

The cook gives the same recipes the same pages on every machine. So `tests/cook/names` holds one line for each sort of page of both tiny worlds: how many there are, and a hash of them all. The one command cooks both worlds and compares. GitHub does so once more on another sort of processor.

Where you change a recipe of a tiny world, or the cook, on purpose, make these files again and look at which lines differ:

```
npm test -- tests/cook/worlds.test.ts -u
```

A line that you did not mean to change is a fault. If only the other processor differs, the cook has used a sum that machines round in their own way. `contract/angles.ts` says which do not.
