import sys,glob
from PIL import Image
out=sys.argv[1]; l=sys.argv[2:]; W=Image.new("RGB",(1600,450*((len(l)+1)//2)))
for i,f in enumerate(l): W.paste(Image.open(f).convert("RGB").resize((800,450)),((i%2)*800,(i//2)*450))
W.save(out,quality=88); print([f.split("/")[-1] for f in l])
