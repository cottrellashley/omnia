def one_source(name, title, by, link, licence, credit):
    q = lambda s: f'"{s}"' if any(c in s for c in ':#©') else s
    return f"source: block:matter/source/{name}\ntitle: {q(title)}\nby: {q(by)}\nlink: {link}\nlicence: {q(licence)}\ncredit: {q(credit)}\n"
def told():
    return '\n---\n'.join([
        one_source('threads-of-the-first-seas', 'Fossil evidence of Archaean life', 'J. W. Schopf', 'https://doi.org/10.1098/rstb.2006.1834', '© The Royal Society 2006. Facts only', 'Schopf 2006, Philosophical Transactions of the Royal Society B 361, 869'),
        one_source('bubbles-on-mats', 'Formation and stability of oxygen-rich bubbles that shape photosynthetic mats', 'T. Bosak, J. W. M. Bush, M. R. Flynn, B. Liang, S. Ono, A. P. Petroff and M. S. Sim', 'https://doi.org/10.1111/j.1472-4669.2009.00227.x', '© The authors and Blackwell 2010. Facts only', 'Bosak and others 2010, Geobiology 8, 45'),
        one_source('sheets-of-cyanobacteria', 'Evolutionary patterns of thylakoid architecture in cyanobacteria', 'J. Mareš, O. Strunecký, L. Bučinská and J. Wiedermannová', 'https://doi.org/10.3389/fmicb.2019.00277', 'CC BY 4.0. Facts only', 'Mareš and others 2019, Frontiers in Microbiology 10, 277'),
        one_source('guide-to-cyanobacteria', 'Oscillatoria, in the guide to cyanobacteria', 'University of Southern California, Dornsife', 'https://dornsife.usc.edu/cyanobacteria-guide/?p=473', '© University of Southern California. Facts only', 'Cyanobacteria Guide, USC Dornsife'),
        one_source('first-jellyfish', 'A macroscopic free-swimming medusa from the middle Cambrian Burgess Shale', 'J. Moon, J.-B. Caron and J. Moysiuk', 'https://doi.org/10.1098/rspb.2022.2490', '© The authors 2023. Facts only', 'Moon, Caron and Moysiuk 2023, Proceedings of the Royal Society B 290, 20222490'),
    ])
