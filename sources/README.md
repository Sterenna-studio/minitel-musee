# Sources des modèles du site

Fichiers d'origine des terminaux et du mobilier, **locaux et hors Git** (seul ce
README est versionné). Ils étaient dans `lemegeton/06_MODEL/` avant que le
personnage n'ait son propre dépôt
([Sterenna-studio/lemegeton-core](https://github.com/Sterenna-studio/lemegeton-core),
12 octobre 2026).

- `06_MODEL/` : Minitel 1982-France (okotaru), 1950's Retro Television (Huuxloc),
  Wood Drawer & Tables Set (brandon_grey), tous CC BY 4.0 ; et le TELTEL de
  CGTrader, **écarté** (licence « Royalty Free, no AI »).
- `06_MODEL/terminatel-255/` : le Terminatel 255 du musée, dessiné dans 3D Builds
  d'après les photos (décembre 2026) : `project/` (pièces) et `built.json`
  (maillages, lus par `tools/prepare_terminatel.mjs`).
- `02_SOURCES_3D/` : Minitel 1 NFZ 300 (Cults, Velta-3D, publié par Arcade
  Makers). D'abord écarté (licence « Cults PU » et « No IA »), il est passé en
  **CC0** le 13 octobre 2026 à notre demande, d'après l'utilisateur : préparé par
  `tools/prepare_nfz300.py` (qui lit ce dossier), assemblé en monobloc d'après
  les photos de l'ACONIT.

Les scripts `tools/prepare_*` lisent `06_MODEL/` par défaut et écrivent les
modèles préparés dans `public/models/`. Licences et raisons des exclusions :
[docs/ASSETS.md](../docs/ASSETS.md).
