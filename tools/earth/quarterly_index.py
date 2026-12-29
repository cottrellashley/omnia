"""Which tiles of the quarterly mosaics lie round New York."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, urllib.request, pyarrow.parquet as pq, io, json
B='https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/tge-labs/sentinel-2-quarterly-cloudless-mosaics/'
q=sys.argv[1]; t=time.time()
raw=urllib.request.urlopen(f'{B}mosaics/quarter={q}/items.parquet',timeout=90).read(); print(len(raw),'bytes',round(time.time()-t,1),'s')
open(f'{WORK}maps/quarterly-readme/items-{q}.parquet','wb').write(raw)
T=pq.read_table(io.BytesIO(raw)); print(T.schema.names, T.num_rows)
print({n:T[n][0].as_py() for n in T.schema.names if n in ('id','bbox','proj:epsg','proj:code','proj:transform','proj:bbox','proj:shape')})
