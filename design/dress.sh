#!/bin/sh
# sh design/dress.sh <item> <pet> <seed> "<clothing description>"   1 generation, then cut out and preview on all five
C=design/pixellab/clothes; V=$C/preview/$1
node --env-file=.env.local design/pixellab-edit.mjs design/pixellab/kids/$2.png $C/$1-on-$2.png "$3" "$4 Change nothing else: keep the face, ears, everything on or above the head, legs, tail, pose and position exactly the same." 2>&1 | grep -E 'saved|Error|generations"' | tail -2
node design/clothes-layer.mjs $1 $2 && node design/kids-sheet.mjs $C/$1-sheet.png $V-earth.png $V-water.png $V-fire.png $V-electricity.png $V-gravity.png
