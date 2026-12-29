def material():
    return """# The way into the sea, from a block of it down to the glass of one living cell: a block of water, a copepod, one drop, and a
# diatom. Each is seen in the one before it. From there the way goes on into the wall of glass.
#
# How large the living things are follows the sources. How many of them there are, and where each is, was arranged by eye, so
# that each is seen by itself. In the open sea they are further apart.
material: sea-water
names: [{ name: Sea water, language: en }]
states:
  - { state: liquid, sample: block:matter/sea/block }
  # Before there were animals. `sea-before-animals.yaml` tells that way.
  - { state: early, sample: block:matter/sea/early-block }
evidence: [{ source: block:matter/source/red-is-lost-first, sure: example }]
"""
def one_source(name, title, by, link, licence, credit):
    q = lambda s: f'"{s}"' if any(c in s for c in ':#©') else s
    return f"source: block:matter/source/{name}\ntitle: {q(title)}\nby: {q(by)}\nlink: {link}\nlicence: {q(licence)}\ncredit: {q(credit)}\n"
def sources():
    return '\n---\n'.join([
        one_source('red-is-lost-first', 'Why are so many deep-sea animals red in color?', 'NOAA Ocean Exploration', 'https://oceanexplorer.noaa.gov/facts/red-color.html', 'Written for the government of the United States, so nobody owns it', 'NOAA Ocean Exploration 2014'),
        one_source('krill', 'Krill', 'Australian Antarctic Program', 'https://www.antarctica.gov.au/about/animals/krill/', '© Commonwealth of Australia. Facts only', 'Australian Antarctic Program'),
        one_source('lights-of-krill', 'Antarctic krill, Euphausia superba. A photograph of 2001 in the photo library of NOAA', 'Wayne Trivelpiece', 'https://noaa.gov/media/87544', 'Made for the government of the United States, so nobody owns it', 'NOAA NMFS SWFSC Antarctic Marine Living Resources Program'),
        one_source('copepods-of-the-ocean', 'Marine copepods, the wildebeest of the ocean', 'D. J. Mayor and others', 'https://doi.org/10.3389/frym.2020.00018', 'CC BY 4.0. Facts only', 'Mayor and others 2020, Frontiers for Young Minds 8, 18'),
        one_source('oil-in-calanus', 'Quantifying the roles of food intake and stored lipid for growth and development throughout the life cycle of a high-latitude copepod', 'T. R. Anderson, D. O. Hessen, W. C. Gentleman, A. Yool and D. J. Mayor', 'https://doi.org/10.3389/fmars.2022.928209', 'CC BY 4.0. Facts only', 'Anderson and others 2022, Frontiers in Marine Science 9, 928209'),
        one_source('size-of-calanus', 'Spatial variability in size and lipid content of the marine copepod Calanus finmarchicus across the Northwest Atlantic continental shelves: implications for North Atlantic right whale prey quality', 'L. K. Helenius and others', 'https://doi.org/10.1093/plankt/fbad047', '© The authors 2023. Facts only', 'Helenius and others 2023, Journal of Plankton Research'),
        one_source('radiolarians-of-today', 'Diversity and ecology of Radiolaria in modern oceans', 'T. Biard', 'https://doi.org/10.1111/1462-2920.16004', 'CC BY-NC 4.0. Facts only', 'Biard 2022, Environmental Microbiology 24, 2179'),
        one_source('tripos-in-the-baltic', 'Ceratium tripos, in the checklist of plankton of the Swedish Meteorological and Hydrological Institute', 'M. Kuylenstierna and B. Karlson', 'https://www.smhi.se/oceanografi/oce_info_data/plankton_checklist/dinoflagellates/ceratium_tripos.htm', '© M. Kuylenstierna and B. Karlson. Facts only', 'Kuylenstierna and Karlson 2006, SMHI and Göteborg University'),
        one_source('bristles-of-chaetoceros', 'Diversity in the globally distributed diatom genus Chaetoceros: three new species from warm-temperate waters', 'Y. Li and others', 'https://doi.org/10.1371/journal.pone.0168887', 'CC BY 4.0. Facts only', 'Li and others 2017, PLOS ONE 12, e0168887'),
        one_source('plates-of-chalk', 'X-ray nanotomography of coccolithophores reveals that coccolith mass and segment number correlate with grid size', 'T. Beuvier and others', 'https://doi.org/10.1038/s41467-019-08635-x', 'CC BY 4.0. Facts only', 'Beuvier and others 2019, Nature Communications 10, 751'),
        one_source('coscinodiscus-granii', 'Coscinodiscus granii, in Phyto’pedia, the phytoplankton encyclopaedia project', 'University of British Columbia', 'https://phytoplankton.eoas.ubc.ca/research/phytoplankton/diatoms/centric/coscinodiscus/c_granii.html', 'CC BY-NC-ND 3.0. Facts only', 'University of British Columbia 2012, after Hasle and Syvertsen 1997'),
        one_source('coscinodiscus-in-light', 'Photo-protection in the centric diatom Coscinodiscus granii is not controlled by chloroplast high-light avoidance movement', 'J. W. Goessling, P. Cartaxana and M. Kühl', 'https://doi.org/10.3389/fmars.2015.00115', 'CC BY 4.0. Facts only', 'Goessling and others 2016, Frontiers in Marine Science 2, 115'),
        one_source('layers-of-coscinodiscus', 'Numerical and experimental investigation of light trapping effect of nanostructured diatom frustules', 'X. Chen, C. Wang, E. Baker and C. Sun', 'https://doi.org/10.1038/srep11977', 'CC BY 4.0. Facts only', 'Chen and others 2015, Scientific Reports 5, 11977'),
    ])
