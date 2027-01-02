![The crossing in Canopy Rush](crossing.jpg)

# Canopy Rush

[Play River Gorge](https://crazysoftwarecoder.github.io/play/canopy-rush/) · [Watch the bridge](https://crazysoftwarecoder.github.io/play/canopy-rush/?cam=hero&hud=0)

Run through Dawnwood, cross the falls and reach the Warden at dusk. If the bridge collapses under you, keep moving right to swim to the bank. Each quarter of the Warden’s health costs it a piece of armor. Watch the core before it fires.

## Encounters

- Dawnwood introduces Ravager rifle bursts, Sky Reaper dives and leaping Crawlers. Jump the Butcher’s charge and keep firing through its armor.
- At the falls, watch the soil for Burrowers. Shoot the Leviathan’s head from the bridge or the river. Both mini-bosses block progress until defeated and restore up to two health segments.
- In the longer ruins, move between the acid droplets from Bloodspores. Break the Juggernaut’s shield or fire past it. Watch the Gunship’s banking runs and the Siege Walker’s glowing barrel before each missile.
- The Warden accelerates after losing its first armor plate. At half health it sprouts claws and launches fireballs. In its last quarter it exposes a pulsing core and spreads acid shots.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Left and right arrows | Joystick |
| Aim or crouch | Up or down arrow | Joystick |
| Jump | Z or space | Jump |
| Shoot | Hold X | Toggle automatic fire |
| Pause | P | Pause |
| Restart | Restart button or Enter after the run | Restart |

## Local build and recording

From the site root, run `bundle exec jekyll serve` and open `/play/canopy-rush/`. No extra graphics build is required. The game runs on a fixed 60 Hz simulation with a 960 × 480 logical canvas and up to 2× rendering resolution.

For the silent scene previews use `?cam=eye` for the morning forest, `?cam=hero` for the bridge or `?cam=away` for the evening encounter. Press 1, 2 or 3 to switch between them. Tap or press Enter for the main menu. Append `&hud=0` for clean captures. During regular play, `?hud=0` hides the instruments. Pause and the end screen still work.

## Art and sound

- The two original sprite sheets, `legion.webp` and `mutants.webp`, were generated with OpenAI image generation for this game. The game animates individual sections in Canvas 2D.
- The four new WebP backgrounds and cutouts are original generated artwork made for this project with OpenAI image generation. They are `dawnwood`, `falls`, `citadel` and `kapok`. The cover is a game capture.
- The existing Canopy Rush collection supplies the launch cover, bough, fauna, runner, kneeling and descent poses, fern, rock, drone, tank and Warden. WebP versions of the eight PNG sprites are used for delivery. Original files are retained. This update does not change the rights to any existing assets.
- The original instrumental score was generated with OpenAI Sound. *Through the Gorge* and *Wrath of the Warden* are two movements of the same orchestral rock piece, each edited for looping. The existing Canopy Rush audio library supplies the introduction score and radio, Joever voice, three shots, land, leap, spark, enemy, blast and cell sounds. Splash noise is synthesized in the game. No music or sound samples were downloaded for this update.
- Canvas 2D draws the bridge, water, light, mist, debris, vegetation and instruments. The scene and motion reviews used [World Taste](https://github.com/StarKnightt/world-taste). The following photographs were used for internal visual comparison only.

| File | Title | Author | License | Source | Search |
|---|---|---|---|---|---|
| away/01-ta-phrom-angkor-camboya-2013-08-16-dd-27.jpg | Ta Phrom, Angkor, Camboya, 2013-08-16, DD 27.JPG | Diego Delso | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Ta_Phrom,_Angkor,_Camboya,_2013-08-16,_DD_27.JPG | Angkor Ta Prohm tree |
| away/02-angkor-ta-prohm-003-door-and-tree-8580825471.jpg | Angkor - Ta Prohm - 003 Door and Tree (8580825471).jpg | Photo Dharma from Penang, Malaysia | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Angkor_-_Ta_Prohm_-_003_Door_and_Tree_(8580825471).jpg | Angkor Ta Prohm tree |
| away/03-ta-prohm-taprohm1265.jpg | Ta Prohm - TaProhm1265.jpg | lumoplank | CC0 | https://commons.wikimedia.org/wiki/File:Ta_Prohm_-_TaProhm1265.jpg | Angkor Ta Prohm tree |
| eye/01-tropical-jungle-at-narayani-nepal.jpg | Tropical jungle at Narayani, Nepal.jpg | Vadim Tolbatov | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Tropical_jungle_at_Narayani,_Nepal.jpg | tropical jungle |
| eye/02-mount-lempuyang-tropical-forest-jungle-bali-indo.jpg | Mount Lempuyang, Tropical forest, Jungle, Bali, Indonesia.jpg | Vyacheslav Argenberg | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Mount_Lempuyang,_Tropical_forest,_Jungle,_Bali,_Indonesia.jpg | tropical jungle |
| eye/03-tropical-evergreen-jungle-khao-lak-thailand.jpg | Tropical evergreen jungle, Khao Lak, Thailand.jpg | Vyacheslav Argenberg | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Tropical_evergreen_jungle,_Khao_Lak,_Thailand.jpg | tropical jungle |
| hero/01-suspension-bridge-in-xitou-nature-education-area.jpg | Suspension bridge in Xitou Nature Education Area.jpg | Dquai | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Suspension_bridge_in_Xitou_Nature_Education_Area.jpg | rainforest suspension bridge |
| hero/02-suspension-bridge-in-the-rainforest-panoramio.jpg | Suspension Bridge in the Rainforest - panoramio.jpg | Edgar El | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Suspension_Bridge_in_the_Rainforest_-_panoramio.jpg | rainforest suspension bridge |
| hero/03-dominica-karibik-suspension-bridge-in-the-rainfo.jpg | Dominica, Karibik - Suspension Bridge in the Rainforest - panoramio.jpg | giggel | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Dominica,_Karibik_-_Suspension_Bridge_in_the_Rainforest_-_panoramio.jpg | rainforest suspension bridge |
| motion/01-00-1838-iguazu-falls-from-the-brazilian-side.jpg | 00 1838 Iguazu Falls from the Brazilian side.jpg | W. Bulach | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:00_1838_Iguazu_Falls_from_the_Brazilian_side.jpg | Iguazu Falls |
| motion/02-00-1854-iguaz-wasserf-lle-s-damerika.jpg | 00 1854 Iguazú-Wasserfälle - Südamerika.jpg | W. Bulach | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:00_1854_Iguaz%C3%BA-Wasserf%C3%A4lle_-_S%C3%BCdamerika.jpg | Iguazu Falls |
| motion/03-iguazu-falls-brazilian-side-2019.jpg | Iguazu Falls Brazilian Side 2019.jpg | Geographer | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Iguazu_Falls_Brazilian_Side_2019.jpg | Iguazu Falls |
| wide/01-iguaz-falls-01.jpg | Iguazú Falls 01.jpg | Bernard Gagnon | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Iguaz%C3%BA_Falls_01.jpg | Iguazu waterfalls aerial |
| wide/02-iguazufallsaerial.jpg | IguazuFallsAerial.jpg | Christopher Meyer | Public domain | https://commons.wikimedia.org/wiki/File:IguazuFallsAerial.jpg | Iguazu waterfalls aerial |
| wide/03-igua-u-waterfalls-from-the-air.jpg | Iguaçu Waterfalls from the air.jpg | Bento Mattos | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Igua%C3%A7u_Waterfalls_from_the_air.jpg | Iguazu waterfalls aerial |
