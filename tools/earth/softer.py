"""softer.py: the way to the shore, without the creases that lie far from any shore. On land nothing asks for more than a few pixels of it, and on the water only how pale it is."""
import numpy as np, cv2
def softer(d,land=(2.5,3.0),water=(2.0,5.0,2.2)):
    """d: how far inside the land each pixel is, in pixels. On land the way counts in full up to land[0], and then slower and slower, by land[1] more at most. On the water creases go between water[0] and water[1] pixels from the shore, by a blur of water[2]."""
    d=d.astype(np.float32); at,more=land
    out=np.where(d>at,at+more*(1-np.exp(-(d-at)/more)),d)
    a,b,wide=water; blurred=cv2.GaussianBlur(np.clip(out,-16,16),(0,0),wide); t=np.clip((-d-a)/(b-a),0,1); t=t*t*(3-2*t)
    return out*(1-t)+blurred*t
