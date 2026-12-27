#!/bin/sh
set -eu
for f in city house interior works field; do bob eval --scene --out assets/$f.glb bob/$f.pipe; done
for s in 0 1 2 3; do bob eval --scene --set series=$s --out assets/motor$s.glb bob/motor.pipe; done
