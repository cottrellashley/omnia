# A. Towns and cities: how well do general rules reproduce the dated growth of real places?

Written 28 December 2026.

**Tags**

- [read] = I opened the full text with WebFetch. That tool returns an extract written by a small helper model, not the raw page, so every number is one step removed. Check an equation against the paper before coding it.
- [abstract] = only the abstract or a catalogue page was opened.
- [from memory, not checked] = no page opened. A lead, never evidence.
- [my arithmetic] = worked out here from the numbers beside it.
- There are no [snippet] lines, because the search tool returned titles and links without text.

**What is missing.** The WebFetch budget shared by all agents (100 calls an hour) ran out in my last round. Nine pages were refused and I did not retry. Thin as a result: question 4 (how long buildings last), building age, EUBUCCO, 3D-GloBFP, ancient scaling, villages, and why towns stand where they do. Roof type was never reached. The unopened pages are listed after section 7.

**Short answer.** Rules reproduce amounts and texture: how much area, how many crossings, how much street, what mix of block sizes. The evidence read here does not show them reproducing places: which field was built on, which street came first. Site, size by date, main streets, planned works and landmarks have to be stored. (The last sentence is my inference.)

---

## 1. Urban growth models tested against real later maps

- **Changed cells are mostly placed wrong.** Across 13 applications of 9 peer-reviewed land change models, error was larger than correctly predicted change in 12 of 13, at the resolution of the raw data. Pontius et al. 2008, "Comparing the input, output, and validation maps for several models of land change", https://link.springer.com/doi/10.1007/s00168-007-0138-2 and https://commons.clarku.edu/faculty_geography/771 [abstract]
- **Models look better where more changed.** Same paper: by the figure of merit, the more accurate applications are those with more observed net change. [abstract]
- **The measure.** FoM = B / (A + B + C + D). A = observed change predicted as no change (misses). B = change predicted correctly (hits). C = observed change predicted as the wrong new class. D = observed no change predicted as change (false alarms). Producer's accuracy = B/(A+B+C). User's accuracy = B/(B+C+D). Pontius et al. 2008. [from memory, not checked]
- **What "12 of 13" means in that measure.** FoM above 50% is the same statement as "correct change is larger than error", so 12 of the 13 had FoM below 50%. [my arithmetic, resting on the formula above]
- **Two baselines to hold any score against.** For one kind of change, with the right total amount p of cells changed: blind random placement gives FoM = p/(2 - p), which is 2.6% at p = 5%, 5.3% at 10% and 11% at 20%. A model with the right total amount beats "nothing changes" only when FoM is above 1/3. [my arithmetic]
- **Per-site values.** I recall a range of about 1% to 59% over the 13 sites. Do not quote before checking the paper. [from memory, not checked]
- **How often models are validated at all.** I recall that 31% of the reviewed applications reported no validation, and that most of the rest tested location and few tested pattern. van Vliet et al. 2016, "A review of current calibration and validation practices in land-change modeling", https://research.wur.nl/en/publications/a-review-of-current-calibration-and-validation-practices-in-land- (the site returned an error) [from memory, not checked]
- **SLEUTH's rules.** Four kinds of growth in each step: spontaneous, new spreading centre, edge, and road-influenced. Five coefficients from 0 to 100: diffusion, breed, spread, slope resistance, road gravity. [from memory, not checked]
- **The closest test to our question.** Goldstein, Candau and Clarke 2004, "Approaches to simulating the 'March of Bricks and Mortar'", rebuilt Santa Barbara year by year from 1929 to 2001 in two ways: interpolation from house construction dates, and SLEUTH run backwards. I recall that both were judged useful, with SLEUTH more flexible because it can extrapolate. https://pubs.usgs.gov/publication/70180934 [from memory, not checked]
- **Not found.** Separate scores for DINAMICA, FUTURES, CLUE, logistic regression or machine learning. A November 2026 preprint compares a neural model with the null and with classical models, but was refused: https://arxiv.org/pdf/2611.19348

## 2. Street networks through time

- **Groane, north of Milan, 125 km2, seven maps 1833 to 2007.** Crossings grew from 255 to more than 5,000. Links grow almost in proportion to crossings. Total length L ~ N^0.54 (theory for a flat lattice: 1/2). Mean degree rises slightly, to 2.8. Strano et al. 2012, "Elementary processes governing the evolution of road networks", https://pmc.ncbi.nlm.nih.gov/articles/PMC3291042 [read]
- **Two processes.** Exploration: a new link with a free end, usually a dead-end branch. Densification: a new link joining two existing streets. Exploration's share falls with time and has nearly vanished by 2007. Same paper. [read]
- **Old main streets last.** More than 90% of the 100 most central links of 2007 already existed in 1833, and almost 60% of the top 1,000. Same paper. [read]
- **Blocks even out.** Cell areas in 2007 follow a power law with exponent 1.9 +/- 0.1. Their relative dispersion falls from 0.5 (1833) to 0.26 (2007). Mean block shape factor is about 0.5 before 1933, and a second peak at about 0.62 appears after 1955. Same paper. [read]
- **New links get shorter.** 90% of new links are shorter than 625 m in 1833, 325 m in 1933 and 225 m in 2007. Same paper. [read]
- **Paris, 33.6 km2 (the 1789 extent), maps of 1789, 1826, 1836, 1888, 1999, 2010.** Edges = 1.55 N (r2 = 0.99). Total length L = a sqrt(N) with a = 8.44 km (r2 = 0.99), derived as L = (<k>/2) sqrt(A N). From 1836 to 1888, crossings went from about 3,000 to about 6,000, and length from about 400 to almost 700 km. Barthelemy et al. 2013, "Self-organization versus top-down planning in the evolution of a city", https://ar5iv.arxiv.org/html/1307.2203 [read]
- **The formula holds up.** With <k>/2 = 1.55 and A = 33.6 km2, the formula gives 492 km at N = 3,000 and 696 km at N = 6,000. The mean street piece is sqrt(A/N): 106 m, then 75 m. [my arithmetic]
- **Haussmann shows only in where things are.** His new roads were about 6% of total length. Counts and lengths stay smooth, and the growth process "is not particularly different from the other previous periods". What broke was the pattern: central streets were redistributed, the number of central nodes within 2 km of the centre fell, block shapes spread out, and many diagonals appeared. Same paper. [read]
- **A generator that makes lifelike streets.** Barthelemy and Flammini 2008, "Modeling urban street patterns", https://arxiv.org/pdf/0708.4360 [read]
  - Growth rule: a road tip M that serves centres A and B moves to M' so as to maximise Delta = [d(M,A) + d(M,B)] - [d(M',A) + d(M',B)], with |MM'| = const << 1. This gives MM' proportional to u_A + u_B, where u_A and u_B are unit vectors from M towards A and B.
  - Loop rule: v is in the relative neighbourhood of centre s if, for every node u, d(v,s) < max(d(s,u), d(u,v)). Every such vertex sends a road to s.
  - Centres are placed at random with P(r) = exp(-|r|/r_c). Every tau_C steps, n new centres are added.
  - Fit to real cities: E is about 1.44 N in the data (E/N from 1.05 to 1.69), and about 1.3 in the model. Length is 1.51 N^0.49 in the data and 1.90 N^0.5 in the model, in scaled units. The cell area exponent is 1.9 in Dresden and 1.9 +/- 0.05 in the model, but only with exponentially spread centres. Shape factor phi = 4A/(pi D^2) is mostly 0.3 to 0.6 in the data and 0.4 to 0.7 in the model.
  - **Its main limit, stated by the authors:** the centres are placed from outside, independent of each other and of the roads. The rule draws streets between given places. It does not find the places.
- **London, nine maps 1786 to 2010.** Crossings follow a logistic (Verhulst) curve, a growth rate with a ceiling, and track population. The authors speculate that the bend roughly matches the green belt, formally adopted in 1953, which "effectively stopped the expansion" of the network. Street length grows with exponent 0.68 over Greater London, and in proportion in the core (the extract does not say against what, presumably network size). The fitted rate and ceiling were lost in the page text. Masucci et al. 2013, "Limited Urban Growth: London's Street Network Dynamics since the 18th Century", https://pmc.ncbi.nlm.nih.gov/articles/PMC3741310/ [read, parameters missing]
- **United States, more than 850 cities and 2,500 counties since 1900.** Rule used: a road is as old as the earliest settlement near it, and it never moves. Built-up area comes from parcel construction years, in 250 m cells and 5-year steps from 1810 to 2016. Mean degree and grid-likeness fall over the century. Burghardt et al., "Road Network Evolution in the Urban and Rural United States Since 1900", https://arxiv.org/pdf/2108.13407 [read]
- **That road-age rule was not tested against old maps.** The paper says its results "only approximate the network existing at a given time". Building coverage is around 60%, and coverage of construction years runs from nearly 0% to nearly 100%. Same paper. [read]
- **Growth laws differ by region.** In 857 US urban areas, 1900 to 2015, the growth exponents of single cities differ, but neighbours resemble each other: the correlation reaches zero only at about 1,000 km. Larger cities have smaller exponents, in 1960 to 2015 only. The page gave no numeric exponents and no out-of-sample test. "Universal Patterns in the Long-term Growth of Urban Infrastructure in U.S. Cities from 1900 to 2015", https://arxiv.org/html/2412.13181v1 [read]

## 3. Scaling laws

- **Medieval Europe, about AD 1280 to 1320, 173 cities.** ln(area) = -2.125 + 0.714 ln(population), so A = 0.119 N^0.714. Exponent 0.714, standard error 0.026, 95% interval 0.662 to 0.766, adjusted R2 0.81. Theory expects 2/3 to 5/6. Cesaretti et al. 2016, "Population-Area Relationship for Medieval European Cities", https://pmc.ncbi.nlm.nih.gov/articles/PMC5051806 [read]
- **By region.** England 0.730 (0.604 to 0.856), n = 40. Germany 0.754 (0.616 to 0.891), n = 40. Northern Italy 0.720 (0.566 to 0.874), n = 30. France and Belgium 0.790 (0.665 to 0.914), n = 63. Prefactors 0.05 to 0.12. Same paper. [read]
  - Warning: the France and Belgium row, as extracted, disagrees with itself. Its standard error of 0.035 does not fit its interval or its R2 of 0.84. Check the table before using it. The pooled row is consistent. [my arithmetic]
- **What the pooled law gives.** 1,000 people: 17 ha. 10,000: 86 ha, or 117 people a hectare. 100,000: 444 ha, or 225 a hectare. The extract did not state the unit; I take it as hectares because the densities come out plausible. [my arithmetic]
- **How far one town may sit from the law.** Not reported in the extract. The standard error implies a residual of about 0.34 times the spread of ln(population). If that spread is near 1, one town's area is typically off by a factor of about 1.4 either way. [my arithmetic, assumed spread]
- **Density falls over time, so the prefactor needs a date.** 30 world cities, 1800 to 2000: density rose in the 1800s, peaked about 1890 +/- 16, then fell 1.0 to 1.5% a year. 20 US cities, 1910 to 2000: down 1.9% a year. 120 cities, 1990 to 2000: down 2.0 +/- 0.4% a year. Angel et al. 2010, "The Persistent Decline in Urban Densities: Global and Historical Evidence of 'Sprawl'", https://www.lincolninst.edu/app/uploads/2024/04/1834_1085_angel_final_1.pdf [read; the regression tables with elasticities were beyond the part returned]
- **Ancient towns.** Theory for the Basin of Mexico: area ~ N^(2/3) for loose settlements and N^(5/6) for settlements with street networks. The measured exponents by period were not retrieved. Ortman et al. 2014, "The Pre-History of Urban Scaling", https://pmc.ncbi.nlm.nih.gov/articles/PMC3922752 [from memory, not checked]
- **Modern theory.** Land area ~ N^(2/3), infrastructure ~ N^(5/6), social output ~ N^(7/6). Bettencourt 2013, "The Origins of Scaling in Cities" (no page located) [from memory, not checked]

## 4. How long buildings last (weakest section)

- **Age alone does not predict demolition.** Yearly hazard rates for the 1841 to 1845 cohort in central Trondheim respond to events at every scale, from global to very local. Demolition slowed markedly after preservation policy took effect in the 1980s. The authors argue for hazard rates that vary by date and place instead of a fixed lifetime. The rates themselves were not on the page. Cord'homme et al. 2025, "Approaching building lifetimes and hazard rates through demolition patterns", https://ideas.repec.org/a/bla/inecol/v29y2025i1p34-46.html [abstract]
- **Leads only, all [from memory, not checked]:**
  - England: about 20% of dwellings date from before 1919.
  - United States: about 12 to 13% of housing units date from before 1940.
  - United Kingdom: demolition of about 0.1% of dwellings a year, or less.
  - Japan: demolished dwellings average about 30 years old.
- **No opened source** gives a survival curve, a yearly demolition rate or a share by country. Do not fix a constant from this section.

## 5. Procedural cities

- **Survey verdict.** The state-of-the-art report describes these systems, but the extract contains no accuracy measure against a real town for any of them. Absence from a survey does not prove that the original papers lack one. Vanegas et al. 2010, "Modelling the Appearance and Behaviour of Urban Spaces", https://www.cs.purdue.edu/cgvlab/www/resources/papers/Vanegas-CGF-2010-Modelling_the_Appearance_and_Behaviour_of_Urban_Spaces.pdf [read]
- **Parish and Mueller 2001, "Procedural Modeling of Cities".** Input: maps painted by a user. Output: street network and facade shader (survey above). [read, through the survey] Reusable: street patterns set by local constraints, and splitting blocks into lots. Assumes a population density map is given. Has no time. [from memory, not checked]
- **Mueller et al. 2006, CGA shape grammar.** Input: grammar rules. Output: building masses and facades. Rome Reborn used it for more than 7,000 ordinary buildings, with landmarks such as the Colosseum modelled by hand. The survey warns that such models "can quickly get out of hand and the design often becomes inconsistent". [read, through the survey] Reusable: the rule form for buildings of one period and region.
- **Weber et al. 2009, "Interactive Geometric Simulation of 4D Cities".** Streets expand, then land use and traffic are simulated, giving roads, parcels and land use over time. The survey calls it "much simpler than full-featured urban simulators". [read, through the survey] Works on real parcel shapes instead of a grid, at about 1 second a time step. https://diglib.eg.org/handle/10.2312/CGF.v28i2pp481-492 [from memory, not checked]
- **Vanegas et al. 2009, visualising simulated cities.** Learns the statistics of an existing layout and draws new layouts like it. Applied to 16,300 km2 with a 30-year prediction. [read, through the survey] Reusable: learn local texture from a stored sample, then extend it.
- **Emilien et al. 2012, "Procedural generation of villages on arbitrary terrains".** Houses and roads attract each other over interest maps, land is then divided into parcels, and an open shape grammar fits houses to the slope. The closest fit for small old settlements. https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf [from memory, not checked]
- **Vanegas et al. 2012, "Inverse Design of Urban Procedural Models".** Searches for the rule settings that hit chosen targets, such as floor area or sunlight. It matches targets, not a real plan. https://www.cs.purdue.edu/cgvlab/papers/aliaga/sigasia12.pdf [from memory, not checked]
- **Kartta Labs 2020, rebuilding real past blocks from maps.** Eight Manhattan blocks, 1900 to 1960: more than 1,000 footprints traced by hand, 333 buildings rebuilt in 3D from photographs. Every feature carries a start and an end date. Buildings without a photograph are plain extrusions, with height set from floor counts. No accuracy figures, and results are called "preliminary". Most modules are open source, and map data is under ODbL. "Kartta Labs: Collaborative Time Travel", https://ar5iv.labs.arxiv.org/html/2010.06536 [read]
- **What Kartta shows about cost.** A real past town came from traced maps and dated features, not from rules. [my inference]

## 6. Guessing a building from its footprint and surroundings

- **Height, trained inside the same city.** Rotterdam, about 200,000 buildings, about 10% used for training. Mean absolute error by what is known: footprint area only 2.3 m; footprint, shape and neighbours 1.8 m; storeys only 1.3 m; storeys, age and floor area 0.8 m (77% of buildings within 1 m); census data only 3.1 m. Storeys times 2.8 m or 3.5 m gives 1.6 m. Biljecki, Ledoux and Stoter 2017, "Generating 3D city models without elevation data", https://3d.bk.tudelft.nl/hledoux/pdfs/17_ceus_3dnoelevation.pdf [read]
- **Height, carried to a new region.** About 11.5 million buildings in the Netherlands, France, Italy and Germany, 152 features. With no German training data: Brandenburg 1.72 m (always guessing the median: 2.56 m), Berlin 3.39 m (median: 4.87 m), R2 0.41 in both. Milojevic-Dupont et al. 2020, "Learning from urban form to predict building heights", https://pmc.ncbi.nlm.nih.gov/articles/PMC7725312/ [read]
- **A little local data helps most where buildings are tall.** Adding a 2% local sample cut Berlin from 3.39 to 2.06 m (R2 0.72), but Brandenburg only from 1.72 to 1.47 m (R2 0.53). Same paper. [read]
- **Tall buildings fail.** The model "has a tendency to strongly underpredict higher buildings". Without local data, most buildings above 10 m were off by more than 2.5 m. Same paper. [read]
- **Building age.** Nachtigall et al. 2023, "Predicting building age from urban form at large scale": the catalogue page has no abstract, and I retrieved no numbers. https://doi.org/10.1016/j.compenvurbsys.2023.102010. For Rotterdam I recall an RMSE of about 11 years when 3D data is available: https://isprs-annals.copernicus.org/articles/IV-4-W5/17/2017/isprs-annals-IV-4-W5-17-2017.pdf [from memory, not checked]
- **EUBUCCO v0.1.** About 202 million buildings in the EU and Switzerland. I recall about 73% with height, 46% with type and 24% with construction year. https://pmc.ncbi.nlm.nih.gov/articles/PMC10027854/ [from memory, not checked]
- **3D-GloBFP.** World building heights for 2020 from satellite data. I recall R2 of 0.66 to 0.96 and RMSE of 1.9 to 14.6 m by region. https://essd.copernicus.org/articles/16/5357/2024/essd-16-5357-2024.pdf [from memory, not checked]
- **Roof type.** Nothing found or opened. A gap.
- **A limit on all of this.** The height studies above are trained on today's buildings. None opened here tests a past date. [my reading]

## 7. Strongest evidence against

1. **Position.** In 12 of 13 model applications, more cells were wrong than right among those that changed. Pontius et al. 2008 (section 1). [abstract]
2. **One city does not follow the law of many cities.** Congestion delay in 101 US cities, 1982 to 2014: pooled exponent 1.36 +/- 0.01. Followed one at a time, about 30% of cities have a single exponent with mean 2.46 (spread 0.91), about 40% break into two regimes, and about 30% show no common pattern. "There is no such scaling at the individual city level but a variety of behaviors." Depersin and Barthelemy 2018, "From global scaling to the dynamics of individual cities", https://ar5iv.labs.arxiv.org/html/1710.09559 [read] This measures traffic delay. Carrying it over to built-up area is my inference.
3. **Decisions leave marks that growth rules do not produce.** Haussmann's Paris (section 2). [read]
4. **Constants are local.** New crossings per person: about 0.0021 in central Paris against 0.019 in an earlier study of another area, a ninefold gap (one crossing per 476 people against one per 53). Barthelemy et al. 2013. [read; ratio is my arithmetic]
5. **The best street rule needs the places given to it.** Barthelemy and Flammini 2008 (section 2). [read]
6. **Towns can stay in places that no longer make sense.** After Rome fell, urban life lapsed in Britain but not in France. Medieval towns stood on Roman sites more often in France, and the difference persists today. So terrain alone cannot give a town's site. Michaels and Rauch, "Resetting the urban network: 117-2012", https://cep.lse.ac.uk/pubs/download/dp1248.pdf [from memory, not checked]
7. **City sizes jump.** Rare, large migration shocks drive city growth, so ranks are unpredictable: dS_i/dt = eta_i S_i + D S_i^beta zeta_i, with eta Gaussian and zeta a heavy-tailed (Levy) noise. Verbavatz and Barthelemy 2020, "The growth equation of cities" (no page located) [from memory, not checked]

## Pages located but not opened, most useful first

| Page | Take from it |
|---|---|
| https://arxiv.org/pdf/2611.19348 | Null model against classical and neural models, with figures of merit |
| https://pubs.usgs.gov/publication/70180934 | How well Santa Barbara 1929 to 2001 was hindcast |
| https://www.jbs.cam.ac.uk/wp-content/uploads/2023/12/eprg-wp1923.pdf | Possibly lifetimes of buildings; contents not confirmed |
| https://energy.ec.europa.eu/system/files/2016-11/characteristics_0.pdf | Possibly shares of dwellings by period and country; contents not confirmed |
| https://searchworks.jioinstitute.edu.in/articles/asx__171846735 | Possibly the abstract of Nachtigall et al. 2023, with errors in years |
| https://pmc.ncbi.nlm.nih.gov/articles/PMC10027854/ | EUBUCCO: share of buildings with height, type, year |
| https://essd.copernicus.org/articles/16/5357/2024/essd-16-5357-2024.pdf | 3D-GloBFP errors by region |
| https://pmc.ncbi.nlm.nih.gov/articles/PMC3922752 | Ancient exponents by period |
| https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf | Village rules and equations |
| https://cep.lse.ac.uk/pubs/download/dp1248.pdf | Shares of towns on Roman sites, Britain and France |
| https://www.census.gov/library/publications/2004/demo/h121-04-1.html | Age of US homes in 2001 |

The full text of Pontius et al. 2008 is still needed for the 13 separate scores. The publisher's PDF could not be fetched.

---

## What could be used

- **Town area from population**, about AD 1300 in western Europe: A = 0.119 N^0.714 (hectares, unit to be confirmed). Expect one town to be off by a factor of about 1.4.
- **Density with a date**: a peak about 1890, then a fall of 1.0 to 1.5% a year.
- **Street totals**: links = 1.44 to 1.55 times crossings; length = (<k>/2) sqrt(A N); block areas with exponent 1.9; shape factor mostly 0.3 to 0.6.
- **Order of growth**: branches first, filling in later, with new streets getting shorter.
- **The growth rule of Barthelemy and Flammini**, to fill the texture between stored places.
- **Old main streets as the best stored data.** Over 90% of the 100 most central links of 2007 were there in 1833.
- **Road age from nearby building age**, as a guess that has not been tested against old maps.
- **Ordinary house heights**: 1.3 m error from storeys, about 1.8 m from footprint, shape and neighbours, for present-day cities.
- **Shape grammars** for ordinary buildings of a period and region, with landmarks stored by hand.
- **Kartta's data form**: every footprint and road with a start and an end date.

## What fails

- Placing growth cell by cell. Correct change exceeded error in 1 of 13 applications.
- Running a law fitted across many cities as the history of one city.
- Planned works such as Haussmann's, and policies such as London's green belt.
- One world constant for crossings per person: ninefold difference between two studies.
- Finding a town's site or centres. The street rule needs them given.
- Tall buildings and landmarks.
- A fixed building lifetime. Demolition follows events and policy.
- Any claim about roofs, building age or survival by country, until the unopened pages are read.

## Tests worth copying

1. **Three maps** (Pontius): the start, the true later map, the prediction. Count hits, misses and false alarms, and report the figure of merit. Never score all cells together, because unchanged cells flatter the result.
2. **Always beside two baselines**: "nothing changes", and blind placement at p/(2 - p). With the right total amount, the bar to beat "nothing changes" is a figure of merit above 1/3.
3. **Null resolution** (Pontius names it in the abstract; this definition is from memory): how coarse the cells must be before the model does as well as "nothing changes". For us it would say from which zoom level a generated town can be trusted. (My inference.)
4. **Hide the middle dates.** Paris has 6 maps, Groane 7, London 9. Give the rules the first and last, then score the hidden ones.
5. **Two separate scores for streets**: totals and texture (N, E/N, L, block exponent, shape factor), and place (share of the 100 most central streets that are right). A generator can pass the first and fail the second.
6. **Leave a region out, then add 2%.** Repeat the Brandenburg and Berlin test: error with no local data, with a 2% sample, and with the plain median. This prices each stored byte.
7. **Fit across cities, test along one city.** Repeat the Depersin check on built-up area before trusting any scaling law through time.
