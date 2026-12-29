"""Today's sheets as raw pixels, and where a place lies on them."""
import json, sys
import numpy as np
D='/home/user/lab/past-pictures/'
S={(s['level'],s['face']):s for s in json.load(open(D+'today/sheets.json'))}
M,R,U=np.array([[0,-1,0],[1,0,0],[0,0,1]],float) # face 3: its middle, its right, its up
def colour(level,face=3):
    s=S[(level,face)]; w,h=s['colour']; return np.memmap(f'{D}today/{level}-{face}-colour.rgba','u1','r',shape=(h,w,4))
def ground(level,face=3):
    s=S[(level,face)]; w,h=s['ground']; return np.memmap(f'{D}today/{level}-{face}-ground.rgba','u1','r',shape=(h,w,4))
def at(lon,lat,level):
    lo,la=np.radians(lon),np.radians(lat); d=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)]); t=np.tensordot(M,d,1)
    a=np.arctan2(np.tensordot(R,d,1),t)/(np.pi/2)+.5; b=np.arctan2(np.tensordot(U,d,1),t)/(np.pi/2)+.5; return a*2**level,b*2**level # in tiles from the left and the bottom
def pixel(lon,lat,level):
    s=S[(level,3)]; a,b=at(lon,lat,level); return (a-s['x'])*256+4,(s['y']+s['up']-b)*256+4
