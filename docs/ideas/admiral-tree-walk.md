# Admiral Tree Walk

Ideas for the map from the city's self-guided **Admiral Tree Walk** ("Massive and Majestic Trees", Trees for
Seattle, City of Seattle; seattle.gov/trees). It starts at the Hiawatha Community Center, 2700 California Ave SW,
and loops through the Admiral District: 25 focus trees, 2 of them Heritage Trees. Jim's copy is a PDF
(`WS_AdmiralWayTreeWalk.pdf`); the facts below are summarized from it.

Possible uses: trees you can walk up to and read (a tree-walk plugin), a hunt token (the acorn), leaves that
change with the season, a side quest that follows the walk.

## A tree hunt (parked, ready for later)

Decided with Jim (Dec 2026): one hunt runs at a time, and every hunt has 9 finds plus a medal (`HUNT_FINDS` in
`src/game/hunt.ts`, tested), so the pocket's two rows of five always fill. Nothing is built yet. When we want it,
it's a second entry in `src/content/hunts.ts`, its tokens in `src/game/tokens.ts` and a switch on /admin/ to run it
between Up the Spine's seasons (fall colors fit best).

The shortlist follows the walk in order. It picks the trees with the best story and leaves out near-duplicates
(three crabapples, two birches, four pines):

| # | Tree (walk no.) | Token | Where |
|---|---|---|---|
| 1 | Northern red oak, Heritage (1) | red oak leaf | Hiawatha, north side of the community center |
| 2 | Norway spruce (2) | spruce cone | Hiawatha, east of the oak |
| 3 | Downy hawthorn (7) | red berries | Hiawatha, NE corner |
| 4 | Littleleaf lindens (8) | heart-shaped leaf | California, west side of the park |
| 5 | 'Zebrina' cedars (10) | gold-striped sprig | West Seattle Library, 2306 42nd Ave SW |
| 6 | Japanese maples (13) | crimson maple leaf | NE corner of 45th & College |
| 7 | Bigleaf maples (19) | giant maple leaf | NE corner of 45th & Holgate |
| 8 | Copper beech (22) | bronze leaf | 1637 45th Ave SW |
| 9 | White oak, Heritage (25) | acorn | 1925 42nd Ave SW |

Medal: a ribbon with an oak leaf ("Heritage Keeper" or similar). Hints come from each tree's fact above. Check
every tree on a recent street view before placing it, since the guide is undated.

## In and around Hiawatha Playfield (on California, by the high school)

1. **Northern red oak, Heritage Tree**: north side of the community center. Measured in 2006 at 112 ft wide,
   77 ft tall, a 14 ft trunk. Native to eastern North America; leaves with shallow, pointed lobes.
2. **Norway spruce**: about 30 m east of the oak. Seattle's largest spruce species, the original Christmas
   tree; its wood makes string instruments and pianos.
3. **Red pines**: three, a few steps north and east of the swings. Rare in Seattle; scaly, red-tinged bark.
4. **Pitch pine**: just west of the red pines, NE corner. Tufts of needles sprout straight from the trunk.
5. **Eastern white pine**: same corner. Five needles to a bundle; reaches 120 ft.
6. **Western white pine**: a few steps north. Native here; Idaho's state tree.
7. **Downy hawthorn**: NE corner of the park. Big leaves; white flowers in spring, bright red fruit in fall.
8. **Littleleaf lindens**: over a dozen on the street on the park's west side (California). Some in Europe
   are over 2,000 years old.

## By the West Seattle Library (42nd Ave & College St)

9. **Variegated Norway maples**: two, in front of the library (2306 42nd Ave SW).
10. **Variegated western red cedars ('Zebrina')**: two, gold and dark green.
11. **Portugal laurel**: in the library garden. Fruit and leaves contain cyanide.

## Along 44th and 45th Ave SW, north to Massachusetts

12. English (Irish) yews, 2229 44th Ave: can live 2,000+ years; medieval longbows.
13. Japanese maples 'Seiryu', seven at the NE corner of 45th & College: gold and crimson in fall.
14. Douglas firs, three at 45th & Walker: the most important timber tree in the US.
15. Père David's maple, NW corner of 45th & Walker: olive bark with white streaks ("snakebark").
16. Siebold's crabapples, three at 2137 45th Ave.
17. Variegated sycamore maple 'Simon-Louis Frères', 1937 45th Ave: cream-splashed leaves.
18. London planes, three at 1911 45th Ave: can top 150 ft.
19. Bigleaf maples, three at the NE corner of 45th & Holgate: native, the world's largest maple and its
    largest leaves; too big to plant as street trees now.
20. Japanese spicebush, 1733 45th Ave: yellow flowers in early March.
21. European white (silver) birch, 1708 45th Ave: weeping twigs.
22. Copper beech, 1637 45th Ave: bronze-purple leaves.
23. Bechtel's crabapple, 4409 SW Massachusetts St: pink flowers that smell like violets.
24. Paper birch, 1746 Palm Ave SW: white bark peeling to orange.
25. **White oak, Heritage Tree**: 1925 42nd Ave SW. Over 100 ft; leaves pinkish in spring, then bright green.
