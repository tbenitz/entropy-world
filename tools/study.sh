#!/bin/sh
set -eu
{ sed -E -e 's/^([[:alnum:]]+) =/_\1 =/' -e 's/ - studs/ - _studs/' bob/house.pipe; cat bob/home-study.pipe; } | bob eval -q --render "${1:-study.png}" -
