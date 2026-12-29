/*
 * marble3-sections.js — what the tower in Keep it rolling is made of (marble3-tower.js). A robot grew them and has shown that each
 * gap can be closed with one of its three pieces, in more than one spot (tests/marble3-fair.test.mjs checks that again).
 *
 * One line each: how hard (0 to 2) | the gate the marble comes from | pieces that are there | the three to choose from |
 * the gate it has to get into | a star | an answer | an answer that also gets the star, if that is another one
 */
export const SECTIONS = `
0|0|fan@1,2<|slide rocket long|4|4,4.5|long@1,4
0|0|ramp@1,2 ramp@0,1|curve bell ramp|6|7,4.5|bell@4,4
0|0|ramp@0,1|belt tramp fan|5|4.75,5.75|belt@2,4|belt@1,4
0|0|long@0,2|wall rocket ramp|7|8,3.75|ramp@4,4|rocket@4,3
0|0|domino@0,2|fan bell tramp|1|3.25,4|fan@8,4<|fan@7,3<
0|0|bell@1,2< tramp@1,3|slide tramp fan|2|5.25,3.75|slide@6,3<|tramp@7,4^2
0|0|long@1,2 ramp@0,1|long wall curve|3|5.5,5.25|long@5,4<|long@6,4<
0|0|belt@0,2|magnet ramp tramp|7|9.5,5|tramp@3,3
0|0|bell@1,2|belt magnet slide|1|3,4.25|belt@3,4<
0|0|bell@1,1 curve@3,1|rocket long ramp|5|7.5,4.5|ramp@7,4<
0|0|belt@1,1 fan@9,2<|bell slide curve|4|5.75,5|slide@1,4|bell@3,5
0|0|ramp@3,1 bell@1,1|belt wall long|2|5.25,4.5|belt@5,4<
0|0|belt@6,2< long@1,1|bell long slide|0|2.25,4.5|long@2,4<
0|0|fan@0,1 long@1,1|ramp belt magnet|3|5.5,4|ramp@6,4<|belt@6,4<
0|0|ramp@1,2|rocket bell wall|6|5.75,4.75|rocket@3,4|rocket@4,4<
0|0|fan@0,2 slide@4,2|fan slide tramp|1|3.75,5.75|fan@8,4<|fan@9,4<
1|0|belt@1,1 slide@5,1< wall@6,3|long bell tramp|5|4.5,4|long@1,4
1|0|belt@0,2 wall@6,5|slide ramp wall|1|2.75,4.75|ramp@3,4<
1|0|bell@1,2 wall@2,3 wall@3,3|belt fan curve|7|8.25,5.25|belt@4,4
1|0|domino@0,1 long@4,2<|magnet slide rocket|3|3,5.75|magnet@3,3
1|0|long@0,1|fan magnet ramp|0|2.25,4.25|fan@7,3<
1|0|fan@1,3|bell wall curve|2|5.75,4.5|curve@6,3<
1|0|ramp@1,1 wall@6,5 wall@7,5|curve tramp magnet|6|8.25,4.75|tramp@3,4<
1|0|long@0,2 belt@1,1< wall@6,4|bell long curve|7|7.75,5.5|bell@4,3
1|0|slide@1,1 wall@0,4 wall@1,4 wall@2,4|tramp slide rocket|2|4.25,5.5|slide@5,3<
1|0|fan@1,1< wall@4,4 wall@5,4 wall@6,4|long ramp belt|6|7,3.75|long@1,3
1|0|slide@1,1 wall@2,5|belt fan slide|3|5.5,5.5|belt@5,4<|belt@5,5<
1|0|long@4,2 long@1,1 wall@0,3 wall@1,3 wall@2,3|ramp fan bell|4|6,5.25|ramp@8,4<|ramp@7,3<
1|0|fan@1,2< fan@0,2 wall@6,4 wall@7,4 wall@8,4|fan wall long|5|5,5.5|fan@7,3
1|0|belt@0,1|tramp magnet slide|1|5.25,3.25|slide@4,4<|tramp@5,5^2
1|0|long@1,2 wall@8,5|rocket wall ramp|0|5,3.5|rocket@5,3^2
1|0|fan@0,1 wall@8,5|bell belt tramp|3|4,4.5|bell@6,4<
1|0|belt@0,1 wall@0,4 wall@1,4 wall@2,4|belt rocket long|7|8.5,4.5|belt@3,4|long@3,3
1|0|domino@1,1 wall@7,5|curve wall tramp|2|5.75,4.75|curve@5,3<
2|0|fan@6,3< belt@1,1|magnet rocket long|2|2.25,3.75|long@0,4
2|0|slide@5,2< belt@1,2|fan ramp slide|7|5.75,5.25|fan@1,4|slide@3,4
2|0|fan@1,2|bell tramp curve|0|2,4.5|curve@3,3<
2|0|bell@1,2<|ramp wall belt|5|4.25,3.25|belt@1,4|belt@1,3
2|0|long@0,2 wall@3,4 wall@4,4 wall@5,4|wall magnet curve|1|2.5,4|wall@5,3
2|0|ramp@2,2< ramp@1,1|bell rocket slide|4|2,4.25|slide@0,3
2|0|long@1,1<|tramp belt slide|6|6,3.25|tramp@0,4|tramp@1,4
2|0|fan@2,2 domino@0,1 wall@3,4 wall@4,4|wall ramp magnet|3|7.5,4|ramp@7,3<
2|0|fan@5,2< long@0,1 wall@8,4|bell long slide|2|2.25,5.25|bell@0,5
2|0|belt@1,2< wall@6,5|tramp rocket belt|5|3.5,4|rocket@0,3
2|0|curve@1,1 ramp@4,2< wall@4,4|fan curve tramp|7|6.75,4.25|fan@1,3
2|0|long@1,2 wall@7,4|rocket magnet slide|3|4.5,5.75|magnet@5,3|magnet@4,3
2|0|long@1,1 fan@3,2|curve long ramp|1|5.75,3.5|long@5,3<
2|0|belt@2,3 long@0,1 wall@2,4 wall@3,4|ramp bell belt|0|5.25,5.25|belt@3,5<
2|0|belt@1,2< wall@8,3 wall@9,3|tramp wall rocket|4|5,4.25|rocket@0,3|rocket@0,4
2|0|domino@3,2 wall@1,3 wall@2,3 wall@3,3|magnet wall curve|3|6.75,4.75|curve@7,3<
2|0|ramp@1,1< wall@8,3|bell slide long|6|3,3.5|long@1,4|long@0,3
2|0|belt@1,2<|fan magnet bell|4|4.25,5.75|fan@0,5
2|0|domino@1,2 wall@6,4|slide ramp curve|2|7,5.25|ramp@4,3<|ramp@6,5<
2|0|ramp@0,1 wall@5,3 wall@6,3|tramp bell magnet|5|5,4.5|bell@3,5
2|0|long@0,1 ramp@4,2< wall@9,3|ramp belt wall|7|5.25,4.25|belt@3,3|belt@3,4
2|0|bell@6,2 long@1,1 wall@2,5 wall@3,5|rocket fan slide|0|4,3.25|rocket@8,3^2
2|0|fan@1,2 wall@3,5 wall@4,5 wall@5,5|tramp magnet slide|1|4.5,4.75|slide@5,3<
2|0|ramp@1,1<|long ramp rocket|6|3.25,3.5|long@1,4|long@0,3
0|1|bell@2,2|belt tramp wall|1|4,3.25|belt@4,4<|belt@4,3<
0|1|fan@1,1|curve bell long|3|6.75,5.5|long@5,4<|long@5,5<
0|1|ramp@2,2|slide rocket ramp|7|5.75,5.5|slide@4,4
0|1|long@5,2< belt@2,2|rocket tramp fan|4|4.5,4.75|fan@0,4
0|1|curve@1,1 fan@5,1<|magnet curve ramp|2|5.5,5|ramp@4,4<|ramp@5,4<
0|1|belt@2,1 slide@5,1|ramp belt slide|0|3,4.25|ramp@4,3<
0|1|belt@0,2|wall fan tramp|6|4.5,5|fan@1,4
0|1|fan@2,2 fan@9,3<|rocket bell curve|4|4.5,4.25|curve@2,4
0|1|domino@1,2 fan@0,2|belt magnet long|3|5.25,5.5|long@5,4<|belt@6,4<
0|1|long@0,2|tramp ramp curve|7|6.5,4.75|tramp@4,3|tramp@5,5
0|1|ramp@1,1 belt@1,2|belt fan wall|1|1.5,5.25|belt@4,4<|fan@7,4<
0|1|ramp@0,2 bell@2,1<|slide curve bell|5|6.75,5.5|slide@2,4|slide@2,3
0|1|fan@1,2 ramp@6,3<|long fan wall|0|4.5,4.75|long@3,4<
0|1|domino@1,2|ramp tramp magnet|2|5.25,5.25|ramp@5,4<|ramp@6,4<
1|1|domino@1,2 long@6,3< wall@1,5|curve ramp long|0|2.75,5.75|long@3,4<
1|1|belt@0,1 wall@3,5 wall@4,5|fan wall rocket|1|3,4.75|fan@8,4<
1|1|long@1,2<|belt slide magnet|3|2.25,5.25|belt@0,4|belt@0,5
1|1|fan@5,1<|bell tramp curve|4|3,4.5|curve@1,3
1|1|ramp@2,1 wall@7,4 wall@8,4|slide wall ramp|7|6.25,4.75|ramp@4,5
1|1|long@2,1 fan@7,2< wall@5,5 wall@6,5 wall@7,5|long magnet fan|2|3.5,5.25|magnet@2,3|long@0,5
1|1|long@6,2< domino@2,1|bell rocket tramp|5|4.75,4|bell@4,4
1|1|belt@4,2< domino@1,1|slide curve tramp|6|6.25,5.75|slide@2,3
1|1|fan@2,1 slide@3,1< wall@0,3|rocket belt tramp|7|3,4|rocket@1,4<
1|1|fan@5,1< wall@5,5 wall@6,5|wall fan magnet|2|1.75,4|wall@1,5|wall@1,4
1|1|domino@1,2 wall@7,4|ramp long belt|3|5,5.5|ramp@5,4<|ramp@5,5<
1|1|ramp@1,1<|magnet tramp bell|4|6.25,3.75|tramp@0,4|tramp@1,5
1|1|ramp@1,1< long@0,3 wall@8,4|slide wall long|0|1.75,5.5|long@2,4<|long@3,4<
1|1|long@2,2 belt@2,1 wall@2,4|rocket belt fan|1|4,4.25|belt@5,4<|belt@5,3<
1|1|belt@0,2 wall@2,4|slide bell ramp|6|7,4.25|bell@4,4
1|1|belt@6,2 fan@2,2 wall@5,3 wall@6,3|long magnet rocket|5|7.25,4.25|magnet@7,4|long@6,4<
1|1|domino@0,2 wall@8,4 wall@9,4|curve ramp fan|7|6.5,5.5|fan@1,4
1|1|belt@0,1|wall curve bell|0|3.25,4.5|curve@3,3<
1|1|long@1,2< wall@1,3 wall@2,3|tramp ramp belt|2|1.75,4.25|tramp@0,5
1|1|domino@2,1 wall@1,3 wall@2,3 wall@3,3|slide fan wall|1|4.5,4.75|slide@5,3<
2|1|fan@1,1|bell curve rocket|0|4.75,3.75|rocket@6,3^2|rocket@6,4^2
2|1|belt@2,1< wall@4,4 wall@5,4 wall@6,4|ramp fan tramp|7|6.75,3.75|tramp@0,4
2|1|long@1,2< wall@9,5|long magnet wall|2|2.5,5.25|long@0,4|long@0,5
2|1|ramp@2,2 wall@4,5 wall@5,5|slide belt wall|3|3.75,5|slide@5,3<
2|1|long@2,1<|slide tramp fan|6|4.5,4.75|fan@0,3|fan@0,4
2|1|domino@2,2 wall@7,4 wall@8,4|belt curve rocket|1|4.25,3.25|belt@4,3<
2|1|domino@5,2 ramp@2,1|rocket bell ramp|4|7.5,4.75|ramp@8,4<
2|1|long@4,1 bell@2,1|curve tramp wall|5|6.75,3.25|curve@8,3<|tramp@8,5^2
2|1|domino@2,1 wall@8,5|wall magnet rocket|4|7.5,5.5|magnet@6,3|magnet@6,5
2|1|ramp@2,1<|fan belt long|6|5.75,5|fan@0,4
2|1|belt@1,2<|magnet slide bell|3|3.5,5.75|slide@0,3|slide@0,4
2|1|long@0,1 belt@4,2 wall@5,5 wall@6,5|ramp belt long|0|3,4.75|long@4,3<
2|1|long@3,1 bell@2,1 wall@4,4 wall@5,4 wall@6,4|magnet fan bell|1|5.25,3.75|bell@8,3<
2|1|long@2,2 wall@6,4 wall@7,4|slide ramp curve|5|8,5.25|ramp@7,5<
2|1|fan@0,2< long@2,1<|ramp tramp fan|7|2.5,4.25|tramp@1,4
2|1|slide@2,1 wall@5,4 wall@6,4|slide rocket bell|2|4.75,3.75|rocket@7,3
2|1|bell@2,1< wall@8,3|wall curve belt|4|1.5,4.5|belt@0,4
2|1|ramp@2,1 belt@3,2< wall@8,3 wall@9,3|tramp wall bell|3|3.25,3.5|bell@1,4
2|1|belt@2,1< wall@4,5 wall@5,5|curve wall magnet|2|1.5,5.25|curve@0,3|curve@0,4
2|1|bell@2,2<|long rocket slide|7|8.75,3.75|rocket@0,3|rocket@0,4
2|1|long@4,3 ramp@2,2 wall@6,5 wall@7,5|tramp ramp belt|5|6,4.75|ramp@7,4<
2|1|fan@5,1< wall@5,3 wall@6,3|bell long tramp|6|5,4.25|long@1,4
2|1|domino@2,2 wall@6,4 wall@7,4 wall@8,4|ramp slide fan|1|4.5,3.75|fan@8,3<
2|1|long@2,2 belt@2,1 wall@1,5|belt bell slide|0|2.75,5.25|slide@4,3<
0|2|belt@2,1|long ramp wall|3|6.5,5.5|long@5,4<|long@5,5<
0|2|fan@3,1 ramp@7,2<|belt magnet slide|7|6.75,4.25|belt@4,4
0|2|domino@2,1|curve bell tramp|2|4.25,4.5|curve@6,3<|bell@6,3<
0|2|fan@3,1<|fan rocket tramp|1|3.25,3.75|fan@8,4<|fan@8,3<
0|2|ramp@3,2 long@6,3<|magnet wall long|5|5.75,4.75|magnet@5,4
0|2|curve@7,1 fan@2,1|tramp fan slide|4|4.5,4|tramp@8,4^2|tramp@8,5^3
0|2|long@1,1 slide@5,1<|ramp bell curve|3|3.25,5.5|ramp@1,4|ramp@1,5
0|2|long@0,1|curve belt ramp|0|1.5,3.5|curve@4,3<|belt@2,3<
0|2|long@4,2< long@3,1|slide tramp curve|4|4.25,5.5|slide@1,4
0|2|long@0,1 belt@3,2|wall fan long|2|4.5,4|long@4,4<
0|2|belt@7,3< long@2,2|bell magnet tramp|1|4.25,3.75|tramp@5,4^2
0|2|slide@7,2 long@3,2|ramp belt rocket|5|5.75,5.25|ramp@7,4<
0|2|fan@0,2 long@6,3|rocket slide fan|6|6,4.75|fan@1,4
0|2|ramp@2,1|ramp slide belt|7|7.25,5|belt@4,4
0|2|curve@5,1< domino@0,1|fan long rocket|2|2.5,4|rocket@0,3
1|2|belt@2,1< wall@5,3 wall@6,3 wall@7,3|ramp tramp bell|1|2.5,4.25|ramp@0,4
1|2|curve@5,1< fan@3,1|long fan magnet|3|4.75,5.25|long@0,4
1|2|long@2,2 wall@7,3|belt curve wall|7|8,5.5|belt@4,4
1|2|slide@6,1< domino@2,1|tramp slide rocket|5|3.25,3.75|slide@1,3|tramp@2,4<
1|2|long@1,2 wall@6,5 wall@7,5 wall@8,5|wall curve bell|4|5.75,4.75|wall@8,4
1|2|fan@2,1 wall@3,5|ramp rocket fan|2|4.75,3.75|fan@9,4<|rocket@7,4^2
1|2|slide@3,1|rocket belt ramp|0|6.5,4.25|rocket@7,3^2|rocket@7,4^2
1|2|long@3,1<|slide magnet bell|3|3,3.25|bell@1,4
1|2|domino@1,1 wall@5,3|slide curve fan|2|1,4.75|curve@0,4
1|2|belt@1,1< wall@8,5|wall tramp belt|5|3.25,3|tramp@0,5|tramp@0,4
1|2|ramp@7,2< fan@1,2 wall@4,3 wall@5,3|belt ramp long|0|5.25,5.5|long@3,4<|long@3,5<
1|2|slide@1,1< wall@9,3|curve long fan|6|2.75,4.75|fan@1,4
1|2|fan@3,1<|slide wall magnet|7|6.5,5.5|slide@3,3|slide@4,4
1|2|long@0,1 belt@2,2|tramp rocket bell|1|3.25,4.5|rocket@5,3^2|rocket@5,4^2
1|2|curve@1,2< long@1,1<|belt bell long|4|3.5,5.5|belt@0,4
1|2|bell@3,1 fan@8,1<|curve fan ramp|2|2.75,5.5|ramp@1,4|ramp@0,4
1|2|ramp@2,1 domino@2,2|magnet wall tramp|4|6.5,5.25|magnet@6,4
1|2|ramp@3,1<|rocket fan curve|3|4,5.5|curve@0,3
1|2|belt@1,2 wall@2,4 wall@3,4|wall rocket bell|7|7.5,5|bell@5,4
2|2|long@3,1 wall@2,4 wall@3,4|tramp curve long|1|5.75,5.5|long@5,4<|long@5,5<
2|2|long@3,1< wall@2,3 wall@3,3 wall@4,3|slide wall fan|3|2.5,5.5|slide@0,4
2|2|long@2,1<|rocket belt magnet|6|1,4|rocket@0,3
2|2|fan@1,1 wall@3,4 wall@4,4 wall@5,4|bell curve ramp|0|4.75,3.75|bell@7,3<
2|2|domino@3,2 wall@6,3 wall@7,3 wall@8,3|wall tramp magnet|5|8.25,5.5|tramp@8,4^3
2|2|belt@1,2< wall@3,4|ramp slide long|2|1.75,5.5|ramp@0,4|ramp@0,5
2|2|long@1,2< ramp@2,1|fan bell magnet|4|5,4.75|fan@0,5|fan@0,4
2|2|long@5,2 long@3,1 wall@4,3 wall@5,3|wall ramp belt|3|7.75,4.25|belt@7,5<|belt@7,4<
2|2|long@2,1< wall@1,3|rocket curve fan|2|2,4.75|curve@0,4|curve@1,4
2|2|belt@3,1<|belt slide long|7|6.25,5.25|long@1,3
2|2|slide@1,1<|rocket bell tramp|7|3,3.5|rocket@0,3
2|2|belt@1,1< fan@5,1<|rocket tramp wall|2|1.25,4.75|wall@1,5
2|2|fan@3,1|ramp magnet slide|5|5.75,5.5|ramp@8,3<|ramp@7,3<
2|2|belt@2,2< wall@5,5 wall@6,5|bell wall curve|4|3.75,4.75|curve@1,3
2|2|domino@1,2 wall@6,4 wall@7,4|long fan rocket|6|5.25,4.75|fan@0,4
2|2|fan@1,1 slide@5,1|belt bell ramp|0|3.25,5|belt@4,4<
2|2|fan@1,1 wall@2,3|slide bell rocket|1||slide@5,3<
2|2|ramp@3,1 wall@4,5 wall@5,5 wall@6,5|wall tramp magnet|3|8,5|tramp@7,4^2|tramp@7,5^2
2|2|bell@3,2<|long fan belt|6|2.75,4.75|long@1,3|long@1,4
2|2|slide@3,1 wall@4,4 wall@5,4 wall@6,4|curve bell magnet|0|4.5,3.75|bell@7,4<
2|2|fan@3,1 wall@1,5 wall@2,5|tramp fan slide|1|7.5,4.75|fan@9,3<|fan@9,4<
2|2|ramp@2,1< wall@5,4 wall@6,4|belt ramp tramp|7|7.25,3.75|tramp@0,4
2|2|slide@1,1< wall@7,3|curve ramp wall|4|2.5,5.5|ramp@1,4|ramp@1,5
2|2|fan@4,2 long@1,1 wall@3,4 wall@4,4 wall@5,4|slide wall rocket|5|8.75,4.75|slide@7,3<|slide@7,4<
0|3|ramp@1,2< ramp@4,1<|long curve wall|5|7.25,5.75|long@1,4|long@2,4
0|3|ramp@6,2< belt@3,2|tramp rocket fan|7|8.25,4.75|fan@2,4|fan@2,3
0|3|long@3,2|ramp belt magnet|4|7.25,5.5|ramp@7,4<|ramp@8,4<
0|3|long@1,1 long@4,2<|belt bell magnet|3|3.5,4|belt@0,4
0|3|fan@7,1< slide@1,1|curve rocket slide|0|2.75,5|curve@4,3<
0|3|belt@3,1|tramp fan belt|1|3.5,4.25|tramp@6,5^3|tramp@7,5^3
0|3|long@1,3 belt@3,2<|slide rocket long|2|4.75,5.25|slide@5,4<
0|3|domino@4,2|magnet belt ramp|6|6.75,5.25|magnet@8,4|ramp@8,4<
0|3|bell@4,2 ramp@5,2<|bell ramp curve|5|4.25,5.5|ramp@3,4|curve@3,4
0|3|long@5,2< fan@2,1|wall long tramp|6|4.5,4.25|long@2,4
0|3|ramp@3,1|fan bell slide|1|2.5,4.75|fan@8,4<|fan@8,3<
0|3|long@1,1 ramp@6,2|rocket magnet curve|0|3.75,4.25|rocket@4,4^2
0|3|fan@4,1<|wall slide tramp|7|6.5,3.25|tramp@5,4
0|3|curve@1,1 ramp@3,1<|belt ramp long|2|6,4.25|belt@5,4<
0|3|long@2,1 domino@3,2|wall long ramp|3|6,4.25|long@5,4<
1|3|domino@2,2 wall@6,3 wall@7,3 wall@8,3|bell ramp rocket|3|3.5,4|ramp@0,4|bell@1,4
1|3|fan@2,1 wall@2,3 wall@3,3|slide tramp curve|4|8.5,4.25|slide@7,4<
1|3|domino@2,2 wall@7,4 wall@8,4|long fan belt|5|1.25,4.75|long@0,4|long@0,5
1|3|belt@2,2< long@4,1<|wall slide magnet|1|0.75,4.75|wall@0,4|magnet@1,4
1|3|ramp@4,1 wall@3,3|tramp fan bell|2|6.25,4.75|fan@9,4<
1|3|curve@1,1 bell@4,2<|belt curve magnet|0|1.75,3.25|belt@3,3<|belt@2,3<
1|3|long@4,1< ramp@1,2 wall@1,4 wall@2,4|wall ramp rocket|7|8.25,4|rocket@3,4
1|3|domino@1,2|tramp ramp belt|3|4,4.5|tramp@0,4|belt@0,4
1|3|fan@7,2<|wall rocket curve|2|3.25,5.25|curve@0,4|curve@0,3
1|3|long@3,1|rocket bell slide|5|7.25,5|bell@8,4<|bell@9,4<
1|3|belt@4,2< wall@8,3 wall@9,3|fan long belt|4|4.75,5.25|long@1,4|belt@1,4
1|3|fan@4,1< wall@4,4|ramp tramp long|1|2.25,4|tramp@5,5^3
1|3|domino@2,1 bell@0,3 wall@6,5 wall@7,5 wall@8,5|magnet wall curve|0|2.5,5.25|magnet@2,4
1|3|ramp@4,1<|slide rocket curve|7|9,5.75|rocket@2,4
1|3|belt@4,1< wall@7,4 wall@8,4 wall@9,4|fan wall tramp|6|6,5.5|fan@0,3|fan@0,4
1|3|domino@2,2 belt@3,1< wall@9,4|magnet fan ramp|3|1.75,5.5|ramp@0,4|ramp@0,5
1|3|fan@3,2 belt@6,2<|long slide rocket|0|3.25,4.5|slide@4,3<
1|3|bell@4,2<|magnet curve ramp|5|3.25,4.25|curve@2,3
2|3|long@2,1<|ramp belt fan|5|4.5,3.75|fan@0,4|fan@0,3
2|3|long@4,1< ramp@1,2< wall@3,3 wall@4,3 wall@5,3|slide bell magnet|1|2.25,4|slide@4,4<|bell@6,3<
2|3|fan@6,2< wall@5,5 wall@6,5 wall@7,5|tramp long rocket|7|8,4.75|long@1,3
2|3|ramp@3,1< curve@1,1< wall@7,3 wall@8,3|curve magnet wall|6|4,4.5|curve@3,3
2|3|fan@2,1|ramp rocket tramp|2|5.75,5.25|ramp@6,3<|ramp@7,3<
2|3|long@1,2< long@4,1<|wall belt curve|4|3.5,5.25|belt@0,4
2|3|belt@3,1|fan tramp bell|0|4.25,3.25|tramp@6,5^3|fan@8,3<
2|3|fan@5,1< wall@2,3|slide long magnet|3|3,5.25|long@0,4|long@0,5
2|3|long@3,2< wall@6,3 wall@7,3 wall@8,3|rocket wall ramp|7|4.5,4.25|rocket@0,4<
2|3|belt@3,1 slide@4,2|tramp bell belt|6|7.25,4.25|bell@8,5<
2|3|long@1,2< wall@4,4|wall magnet rocket|2|1.25,5|wall@0,5
2|3|curve@8,2 long@4,2|ramp slide curve|1|5.5,4.5|slide@5,3<
2|3|domino@4,2 fan@1,2 wall@3,3 wall@4,3 wall@5,3|magnet fan tramp|5|7.5,5|magnet@7,3
2|3|ramp@4,2 wall@4,4|belt curve slide|0|4.5,3.25|belt@5,3<
2|3|long@1,1< wall@3,5 wall@4,5|long ramp fan|2|2.5,5.25|ramp@0,4
2|3|fan@6,2< ramp@4,1< wall@7,4|bell rocket curve|4|3,5|curve@1,3
2|3|curve@6,1 fan@4,1|tramp bell magnet|3|4,3.5|tramp@7,5^3
2|3|slide@2,1<|wall fan ramp|5|3.5,4|fan@0,4|fan@0,3
2|3|belt@5,2 belt@2,1|long belt slide|1|5,3.5|long@5,3<
2|3|fan@1,1 long@4,2 wall@3,5|rocket slide curve|0|3.5,4.75|rocket@8,3^2|rocket@8,4^2
2|3|belt@4,1 wall@5,3 wall@6,3|long tramp bell|5|6.75,4.5|bell@8,5<
2|3|ramp@4,1 curve@6,2|ramp wall fan|4|8.5,4.5|ramp@8,4<
2|3|belt@3,1< wall@6,3 wall@7,3 wall@8,3|belt fan curve|6|5.5,3.75|fan@0,3
2|3|fan@1,2 long@3,3<|tramp rocket long|7|2,4.5|rocket@1,4<
0|4|ramp@4,1< curve@1,2|tramp fan slide|1|3.5,3.75|fan@8,4<
0|4|fan@8,1<|magnet curve ramp|4|3.25,5|curve@1,3
0|4|slide@7,1< fan@2,1|long rocket bell|6|6.25,5.25|long@2,4
0|4|fan@9,1< ramp@2,1|rocket belt wall|2|2.75,5.5|belt@5,4<|belt@4,4<
0|4|ramp@7,2< domino@4,1|ramp tramp curve|0|5,3|tramp@5,3^3
0|4|bell@5,2<|long ramp belt|3|4.5,5.75|ramp@2,4
0|4|belt@4,2<|slide curve ramp|5|5.5,5|slide@1,3
0|4|long@0,3 long@4,2<|rocket tramp wall|7|7,3.75|tramp@4,4
0|4|long@4,1< curve@1,1|wall fan bell|3|6.25,5.5|fan@9,4<|fan@9,5<
0|4|long@5,1<|tramp belt magnet|6|6.25,5.25|belt@3,3|belt@2,4
0|4|belt@4,2 ramp@7,2<|wall rocket ramp|1|3.75,5|rocket@5,4^2|wall@5,4
0|4|ramp@5,1<|bell long slide|7|5.5,5.5|long@2,3|long@2,5
0|4|belt@4,1< slide@1,1|fan belt tramp|2|4.25,5|belt@5,4<
0|4|long@6,2< belt@3,1|ramp rocket magnet|0|4.5,3.25|ramp@4,4<|ramp@4,3<
0|4|fan@3,1 slide@7,1<|slide curve long|5|5.5,4.75|long@1,4
1|4|long@5,1< long@4,2<|tramp curve fan|4|3,5.5|curve@1,3|curve@2,4
1|4|ramp@5,1< wall@8,4 wall@9,4|slide belt wall|6|5.25,4.25|slide@2,3
1|4|belt@4,1 wall@0,5 wall@1,5|magnet tramp bell|3|4.25,4.5|tramp@7,5^2|tramp@7,4^3
1|4|domino@3,2|fan wall ramp|5|4,5.5|fan@0,3|fan@0,5
1|4|ramp@4,1|magnet long belt|1|5.75,4.25|long@4,3<|long@4,4<
1|4|ramp@4,1 wall@0,4|ramp slide rocket|0|3.75,5.25|rocket@6,3^2|slide@5,3<
1|4|ramp@8,2< long@3,1 wall@2,5|belt curve rocket|7|9.25,3.25|belt@5,4|rocket@6,3<
1|4|long@0,2 domino@3,1 wall@0,3 wall@1,3|wall bell tramp|1|4,4.5|bell@5,4<|bell@5,5<
1|4|long@4,1< wall@2,5 wall@3,5|magnet curve bell|4|3.75,4.75|magnet@2,3
1|4|slide@3,1< wall@5,4 wall@6,4 wall@7,4|slide fan long|3|4,4.5|slide@0,3
1|4|fan@4,1 wall@4,4|tramp wall curve|5|8.25,3.75|wall@8,5|tramp@8,5^2
1|4|belt@4,1 wall@1,4 wall@2,4 wall@3,4|rocket ramp belt|2|6.75,4.25|belt@6,4<
1|4|long@2,1 ramp@6,2< wall@8,5|bell fan magnet|0|2.25,4.25|fan@7,4<|bell@4,4<
1|4|long@3,2<|long slide ramp|6|4,3.5|long@1,3
1|4|ramp@4,1< long@3,2<|wall rocket long|7|7,5|rocket@1,3<|rocket@1,4<
1|4|belt@5,1< domino@4,3|magnet curve fan|5|5.75,4.75|curve@2,3
1|4|domino@2,1 wall@2,5 wall@3,5|slide bell tramp|2|4.5,5|bell@0,4
1|4|domino@4,1 wall@6,5 wall@7,5 wall@8,5|ramp belt tramp|4|5.5,4.75|ramp@7,3<
1|4|domino@6,3 fan@4,1|wall curve bell|1|4,3.25|wall@5,4|bell@5,4<
2|4|fan@3,2 wall@4,4 wall@5,4 wall@6,4|long fan wall|0|3,5.5|long@5,3<
2|4|long@4,1|magnet tramp bell|5|6.5,3.25|bell@9,3<|bell@8,3<
2|4|domino@5,1 wall@0,3 wall@1,3 wall@2,3|ramp curve rocket|1|3.75,3.75|rocket@8,3^3|rocket@8,4^3
2|4|ramp@4,1< wall@5,3|slide magnet belt|6|5.25,5.25|slide@2,3|slide@1,3
2|4|belt@5,2|tramp wall ramp|3|6.25,5.25|ramp@7,3<
2|4|long@2,1< wall@1,3 wall@2,3|fan slide bell|2|1.75,4.75|fan@0,5<
2|4|fan@6,2< wall@7,3 wall@8,3|ramp curve long|7|5,4.5|curve@3,3
2|4|domino@3,2|rocket wall tramp|4|3.25,3.25|tramp@2,3
2|4|fan@8,1< long@2,2<|curve belt bell|5|2.75,4.5|belt@1,3|belt@1,4
2|4|fan@6,1< curve@1,1< wall@0,5|rocket wall slide|3|4.5,5.5|wall@1,4|rocket@0,3
2|4|slide@5,1 ramp@7,3< wall@4,5|tramp magnet slide|6|7.5,5.5|magnet@6,4|magnet@7,4
2|4|bell@5,1 wall@3,4 wall@4,4|long fan magnet|0|3.25,3.75|long@4,3<
2|4|ramp@4,1< wall@1,4 wall@2,4|fan ramp belt|2|0.75,5.25|fan@0,3<|ramp@0,5
2|4|fan@4,1 wall@2,4|belt tramp long|1|4.25,3.25|tramp@7,5^3
2|4|long@2,1< wall@9,5|rocket magnet curve|7|7,5|rocket@0,3
2|4|slide@5,1< wall@3,3 wall@4,3 wall@5,3|wall slide bell|4|3,4.75|slide@0,4|slide@1,4
2|4|belt@5,1< fan@1,2 wall@3,4 wall@4,4 wall@5,4|ramp curve belt|2|7.25,5|belt@5,5<
2|4|curve@5,1< wall@3,3 wall@4,3|ramp bell slide|5|2.5,5|ramp@2,4|ramp@2,5
2|4|slide@5,1|bell curve tramp|3|5.75,3.75|curve@7,3<|tramp@8,5^3
2|4|slide@5,1 wall@9,5|wall long fan|1|7.75,4.75|long@5,3<|fan@9,4<
2|4|ramp@5,1 bell@7,2|rocket tramp fan|0|5.5,4.25|rocket@8,3^2|rocket@8,4^2
2|4|curve@5,1< fan@4,1 wall@7,5 wall@8,5|curve magnet belt|6|5.75,4.75|curve@2,3
2|4|domino@2,2 belt@4,1<|wall bell rocket|2|2,4.5|bell@0,4|bell@0,5
2|4|bell@5,2< wall@7,3|belt ramp fan|7|6.75,5.25|fan@1,3
0|5|long@3,1<|curve tramp long|4|5.75,4.75|curve@1,3|long@1,4
0|5|fan@3,1 ramp@8,3<|bell ramp belt|7|9.75,5.25|ramp@6,4|ramp@7,4
0|5|ramp@6,1< long@1,2<|wall slide rocket|0|3.5,5.75|slide@4,3<|slide@3,4<
0|5|long@3,1< long@1,2|belt fan magnet|3|5.5,5.25|belt@5,4<|belt@6,4<
0|5|ramp@4,2 ramp@5,1<|fan long wall|1|6.75,5.25|long@4,4<|long@4,5<
0|5|fan@0,3 long@6,1<|bell fan ramp|2|3.75,5.75|fan@8,5<
0|5|ramp@6,1<|rocket slide tramp|6|4,3.5|slide@2,3|rocket@3,3<
0|5|long@5,1< domino@4,2|magnet belt tramp|3|4.25,3.25|magnet@3,4|belt@1,3
0|5|belt@6,2<|belt slide curve|5|6.5,5.75|belt@2,4
0|5|bell@6,1<|rocket wall tramp|7|4.5,3.25|tramp@3,4
0|5|belt@4,1 ramp@6,3<|curve ramp magnet|6|4.5,5.5|curve@4,4
0|5|fan@8,2<|ramp long magnet|4|4.5,4.75|long@1,4
0|5|belt@5,2< long@0,2|wall fan ramp|0|0.5,5.5|fan@7,4<|fan@6,3<
0|5|domino@4,1 ramp@1,2|rocket bell ramp|7|6.5,4|rocket@3,3|rocket@3,4<
0|5|long@3,1< curve@1,1|ramp belt curve|2|4.5,4.75|ramp@4,4<
1|5|bell@6,2<|wall long curve|7|5.75,5.5|long@3,4|long@2,5
1|5|fan@4,2 wall@1,4 wall@2,4 wall@3,4|ramp belt rocket|3|8.5,5|belt@7,4<|belt@6,5<
1|5|long@3,1 wall@5,3|tramp bell fan|5|7.75,4.75|bell@8,4<|bell@9,4<
1|5|domino@4,2|magnet slide fan|4|4.5,4.25|slide@1,4|slide@1,3
1|5|bell@6,1< wall@4,3 wall@5,3 wall@6,3|ramp tramp slide|6|7.25,3|tramp@1,4
1|5|domino@4,1 wall@1,5 wall@2,5|belt curve magnet|1|2.25,4.75|magnet@2,3
1|5|long@4,2|long bell rocket|0|3,5|rocket@8,3^2|rocket@8,4^2
1|5|belt@2,3< long@6,1<|curve fan wall|2|0.5,4.75|curve@0,4
1|5|fan@8,1< belt@5,1< wall@7,3|ramp tramp wall|4|3,5.5|ramp@1,3|ramp@1,5
1|5|belt@5,2< wall@7,3 wall@8,3|rocket bell fan|7|7.25,5.75|fan@1,4
1|5|ramp@5,1< wall@4,3|slide long belt|6|5.25,5.25|long@2,4|long@1,4
1|5|long@5,2< wall@2,4 wall@3,4 wall@4,4|wall curve magnet|4|5.5,5|wall@2,3
1|5|belt@5,1 ramp@8,1< wall@0,4|rocket ramp belt|1|1.25,4|belt@4,4<|rocket@6,3^2
1|5|fan@8,1< wall@3,5 wall@4,5|magnet tramp slide|3|4,4.75|tramp@0,5<
1|5|fan@3,2 wall@4,3|long bell ramp|5|6.75,4.75|ramp@8,4<|ramp@8,3<
1|5|fan@6,2 fan@7,1 wall@0,5|wall rocket bell|0|0.25,4.75|bell@4,4<|rocket@5,3^2
1|5|slide@6,1 wall@1,4 wall@2,4|rocket slide fan|2|8.25,3.25|fan@8,4<
1|5|fan@2,3 long@6,1< wall@1,3|curve long tramp|3|6.75,4.5|curve@7,3<
1|5|slide@2,1 ramp@5,1<|belt slide fan|0|2.75,4.75|slide@4,3<
1|5|domino@3,1 wall@2,4|tramp curve magnet|1|2.25,5.25|magnet@1,4|tramp@1,5
2|5|long@5,1< belt@2,2<|belt curve bell|5|2.5,4.25|belt@1,3|belt@1,4
2|5|fan@4,2 ramp@6,2 wall@0,4 wall@1,4 wall@2,4|rocket long wall|2|6.5,5.5|long@6,4<|long@6,5<
2|5|fan@8,2< wall@4,3|tramp slide magnet|6|6.5,5.5|slide@2,4|slide@3,4
2|5|long@1,2< long@3,1<|fan magnet ramp|4|5.5,4.75|fan@0,5|fan@0,4
2|5|ramp@6,1 wall@4,3|bell ramp tramp|3|6.75,3.25|ramp@7,3<
2|5|fan@6,2< wall@4,3 wall@5,3 wall@6,3|rocket belt fan|0|7,4.25|rocket@6,4^2
2|5|slide@6,1|slide tramp curve|1|7.75,5|tramp@7,5^3
2|5|ramp@5,1< long@3,2<|long wall bell|7|6.5,5|long@2,3|long@1,3
2|5|fan@4,1|long curve rocket|5|8.25,4.5|curve@8,4<|long@6,4<
2|5|fan@9,2< wall@4,5 wall@5,5|magnet slide fan|4|5.75,4.75|magnet@4,3
2|5|domino@5,2 wall@7,4|bell ramp fan|3|7.25,3.75|bell@9,3<|bell@9,4<
2|5|slide@6,1 wall@0,4 wall@1,4|wall belt slide|2|7.25,4.25|belt@6,4<
2|5|domino@3,2 wall@2,5 wall@3,5|belt rocket ramp|7|8,4.25|rocket@1,3<|rocket@2,3<
2|5|belt@4,2<|curve magnet tramp|6|4,5.25|curve@3,3|curve@3,4
2|5|fan@8,1< belt@2,2 wall@5,4 wall@6,4 wall@7,4|ramp fan wall|0|3.5,4|fan@7,3<
2|5|slide@6,1 wall@2,5 wall@3,5 wall@4,5|bell magnet rocket|4|7.5,4|bell@8,4<|bell@9,4<
2|5|long@3,2< wall@1,3 wall@2,3 wall@3,3|ramp long tramp|2|4,4.5|ramp@0,4|long@0,4
2|5|long@3,2 domino@4,1|slide wall magnet|1|3.25,5.5|slide@5,3<
2|5|domino@5,1 fan@3,1 wall@4,5 wall@5,5 wall@6,5|wall belt ramp|5|7.25,5.25|wall@8,5
2|5|ramp@5,1|magnet tramp rocket|3|6.25,4.25|tramp@7,5^2|tramp@8,5^2
2|5|long@4,2 wall@4,4 wall@5,4|fan slide long|1|4.5,3.75|long@5,3<
2|5|curve@6,1 wall@8,3|belt curve slide|3|5.75,5.5|belt@7,4<
2|5|ramp@5,1 wall@3,5 wall@4,5 wall@5,5|fan ramp curve|0|2.75,4.75|fan@9,3<
0|6|fan@8,2<|belt magnet fan|4|3.75,5.25|belt@1,4|belt@0,4
0|6|long@4,1 fan@9,2<|ramp slide rocket|5|6.5,4|ramp@3,4|ramp@4,3
0|6|fan@8,1< slide@0,1|tramp long bell|0|4,5.25|long@2,4<|long@3,5<
0|6|curve@3,2 slide@5,1<|curve ramp wall|2|4.25,4.75|curve@6,3<
0|6|belt@5,2<|fan tramp slide|6|6,5.75|fan@1,4|fan@0,4
0|6|bell@7,2<|bell rocket curve|6|5.5,3|bell@4,4
0|6|domino@5,1|ramp rocket slide|7|5,3.5|slide@3,3|ramp@4,3
0|6|long@6,1< ramp@3,3|curve long magnet|3|5.25,5.25|long@5,4<|long@5,5<
0|6|domino@5,2 bell@7,1<|fan magnet bell|4|4.5,4.25|magnet@4,4
0|6|ramp@6,1<|wall tramp belt|0|2.5,5.5|belt@2,4<|belt@3,4<
0|6|long@6,2< slide@2,1|fan ramp curve|1|4,5.25|fan@8,4<|fan@7,5<
0|6|long@6,1< domino@4,3|rocket tramp wall|7|9,4.75|tramp@2,4<
0|6|long@5,1 long@6,3<|ramp magnet long|5|5.75,5.25|ramp@4,4|ramp@4,5
0|6|ramp@5,2 ramp@7,1<|bell belt slide|3|5.75,5.25|belt@6,4<|belt@7,4<
0|6|fan@8,2< long@4,2<|wall long belt|5|4.25,5.25|long@1,4|long@0,4
0|6|long@6,2<|magnet tramp rocket|0|1,4.5|tramp@4,3^2|tramp@3,4^2
1|6|ramp@7,1|tramp slide bell|4|6.25,4.75|tramp@8,4^2
1|6|bell@5,2< bell@7,1<|ramp magnet belt|6|6.5,3.5|belt@2,4|belt@3,3
1|6|long@0,2 domino@5,1 wall@2,5 wall@3,5|fan curve wall|0|1.75,4.75|fan@6,3<|fan@7,3<
1|6|fan@8,1< wall@3,3 wall@4,3 wall@5,3|long rocket curve|2|2.75,4|curve@0,4|long@0,4
1|6|long@6,1< wall@7,5 wall@8,5|magnet ramp belt|5|5,4.5|ramp@3,4
1|6|long@4,1< wall@8,4|long bell wall|3|3.25,5.5|long@0,4|long@0,5
1|6|ramp@1,2 long@4,1< wall@0,3 wall@1,3|slide ramp rocket|7|5.5,5.5|slide@3,3|slide@3,4
1|6|belt@7,2< wall@0,3|rocket tramp wall|1|3.75,3.25|rocket@5,4^2|tramp@5,4^2
1|6|curve@7,1< domino@3,2|fan long bell|2|3.75,3.5|bell@1,4
1|6|long@5,1 wall@2,5 wall@3,5 wall@4,5|wall fan slide|5|6.25,5|wall@8,5|slide@7,3<
1|6|ramp@6,1< wall@9,4|magnet belt curve|6|4.25,4.75|belt@3,4
1|6|ramp@6,1< wall@2,4 wall@3,4|tramp ramp curve|7|9,5.5|ramp@4,3|curve@5,3
1|6|domino@6,2 wall@1,3|rocket fan bell|0|3.75,5.75|fan@7,4<|fan@6,5<
1|6|fan@8,1< wall@8,3 wall@9,3|curve long belt|3|3.25,5.25|curve@1,4
1|6|fan@7,2<|tramp bell long|1|7.5,4.25|long@5,3<|long@5,4<
1|6|slide@5,1<|rocket magnet belt|7|1.75,4.25|rocket@2,3<|rocket@1,4<
1|6|belt@7,1< wall@5,4 wall@6,4 wall@7,4|tramp fan slide|0|3.5,5.5|tramp@3,5^2
1|6|curve@4,1 bell@7,2<|bell rocket magnet|5|6.75,3.75|magnet@7,3|magnet@6,3
2|6|belt@5,2|wall slide belt|2|6.75,3.25|slide@6,3<|belt@6,3<
2|6|long@4,1< wall@4,4 wall@5,4|tramp magnet curve|6|6.5,4.5|tramp@1,5
2|6|long@4,1 wall@7,5 wall@8,5 wall@9,5|ramp fan rocket|1|3.25,4.75|fan@9,3<
2|6|bell@7,2 wall@6,3|bell tramp long|5|8,3.25|bell@9,4<
2|6|ramp@7,1< wall@3,4 wall@4,4 wall@5,4|bell wall belt|3|2.25,5.25|belt@1,5
2|6|ramp@6,1|tramp ramp rocket|0|4.75,3.25|rocket@8,3^2
2|6|fan@7,2<|fan curve wall|4|7.25,4.75|curve@7,3<
2|6|fan@9,1< fan@5,2<|rocket long slide|2|5,5.25|long@0,4
2|6|slide@2,2< long@5,2< wall@2,4|magnet ramp tramp|7|6.5,4.5|ramp@4,4
2|6|ramp@7,1< wall@4,4|magnet wall curve|0|3.5,4.25|wall@5,3
2|6|bell@7,2< wall@6,5 wall@7,5|fan slide belt|5|5.5,5.5|fan@0,4
2|6|bell@7,1|long belt rocket|1|7,4|rocket@8,3^3|rocket@8,4^2
2|6|domino@4,1|bell ramp magnet|6|5.5,5|ramp@3,3|bell@3,3
2|6|domino@4,1 wall@0,4|slide rocket curve|3|4,5|curve@1,4|curve@1,3
2|6|belt@6,1 wall@3,3 wall@4,3 wall@5,3|slide fan magnet|4|7,5.5|slide@7,3<|slide@7,4<
2|6|long@4,2< long@0,3 wall@0,5|tramp wall bell|2|4.25,4|bell@4,5<
2|6|slide@3,1 fan@8,1<|bell ramp belt|1|4.75,3.25|belt@5,3<
2|6|long@6,1< domino@2,3|magnet long wall|6|4.25,5.5|long@1,4|long@1,5
2|6|long@5,1|curve tramp fan|0||tramp@7,4^3
2|6|belt@2,2< fan@9,2<|bell tramp ramp|7|8.25,5.25|ramp@4,3|ramp@5,3
2|6|belt@6,2 wall@2,4 wall@3,4|rocket slide curve|4|9,5|slide@7,3<|slide@7,4<
2|6|bell@7,1 belt@6,2|wall fan slide|3|7.75,4.5|fan@9,5<|fan@9,4<
2|6|ramp@7,1< domino@3,1|magnet wall long|7|4.25,3.5|long@2,3
2|6|domino@2,3 long@5,1<|fan rocket bell|2|3.25,5.25|bell@0,5|bell@1,5
0|7|curve@5,1< fan@9,2<|ramp slide rocket|5|4.25,4.75|ramp@3,4
0|7|slide@6,1<|tramp magnet belt|4|4.25,4.25|belt@2,4
0|7|ramp@7,1<|long wall curve|0|1.5,5.5|long@3,4<
0|7|ramp@7,2< ramp@8,1<|bell fan tramp|6|8.25,5.75|fan@1,4|fan@2,4
0|7|belt@6,1<|slide rocket wall|7|5.75,5.5|slide@3,3|slide@3,4
0|7|bell@8,2<|magnet tramp bell|1|0.75,5.5|tramp@5,3^2|tramp@4,3^3
0|7|fan@9,1< belt@6,1<|curve rocket fan|3|5,5|curve@1,4|curve@1,3
0|7|domino@5,1 slide@2,1|belt slide long|2|5,4.5|belt@5,4<
0|7|slide@2,1< long@5,1<|ramp belt wall|5|4.25,5.5|ramp@3,4|belt@2,5
0|7|domino@5,1|bell curve rocket|6|8.5,4|bell@3,3|rocket@2,3<
0|7|domino@5,1 ramp@3,3|ramp long tramp|1|4.25,4.5|long@3,4<
0|7|fan@9,1< long@0,2|fan curve magnet|2|4.25,5|fan@8,4<
0|7|long@6,2<|slide bell ramp|0|2,5.5|slide@3,4<
0|7|belt@7,2< ramp@5,2|fan long belt|3|6.25,4.75|long@5,4<
0|7|fan@4,2 domino@5,1|rocket tramp bell|4|5.75,5.25|bell@2,4|bell@3,4
1|7|ramp@7,2< wall@3,3|wall tramp rocket|7|8.25,4.75|rocket@5,3<
1|7|belt@6,2|slide bell belt|3|6,4.25|belt@7,4<|belt@7,3<
1|7|belt@2,3 long@6,2< wall@9,4|fan curve ramp|1|3.75,5.75|fan@8,5<
1|7|belt@7,2< wall@1,3|magnet tramp long|0|2.5,3.5|long@3,4<|tramp@4,4^2
1|7|long@5,1< wall@4,3 wall@5,3|fan wall curve|4|5.75,5.5|curve@2,4|fan@0,5
1|7|domino@5,2 wall@4,5 wall@5,5 wall@6,5|ramp long slide|6|7,4.75|ramp@3,3
1|7|belt@5,2 domino@6,1 wall@0,5 wall@1,5|bell tramp rocket|5|5.5,5.25|bell@9,4<|tramp@8,5^3
1|7|domino@1,2 long@5,1<|tramp magnet curve|2|1.75,3.25|tramp@0,4
1|7|fan@9,1< wall@8,3|wall slide fan|3|3.5,5.5|slide@0,4
1|7|belt@6,1< wall@1,4 wall@2,4|magnet bell long|5|7,4.75|magnet@5,4|bell@4,4
1|7|fan@9,2 wall@7,3 wall@8,3|ramp belt rocket|7|6.75,4.25|ramp@4,4
1|7|long@5,1< wall@1,4 wall@2,4 wall@3,4|wall bell magnet|4|6,4.5|wall@1,3|bell@3,3
1|7|ramp@8,1< wall@6,4 wall@7,4 wall@8,4|belt curve long|1|3.75,5.25|belt@3,5<
1|7|ramp@7,1< long@2,2|ramp fan rocket|0|4.5,4|fan@8,3<
1|7|fan@9,2<|rocket slide tramp|6|5.5,5.75|slide@2,3|slide@2,4
1|7|long@0,3 long@6,1<|tramp curve ramp|2|4,5.5|curve@5,4<
1|7|long@5,2< wall@2,5|magnet bell long|4|5.5,5.25|long@1,4
1|7|bell@8,1< long@4,1<|wall slide bell|3|3.5,4.75|bell@2,4|bell@1,4
1|7|ramp@7,1 wall@3,5 wall@4,5|tramp fan belt|0|3.25,4.75|tramp@8,4^3
1|7|bell@8,2< wall@5,5|rocket wall ramp|6|6,4.75|rocket@3,3
2|7|long@5,1< wall@7,3 wall@8,3 wall@9,3|fan belt wall|7|4.75,5.25|belt@3,4|belt@3,5
2|7|belt@6,2 wall@4,4 wall@5,4|long rocket tramp|4|7.25,4|long@5,5<|rocket@8,4^2
2|7|long@5,1< long@4,2< wall@4,3 wall@5,3|curve slide magnet|6|6.5,5.75|slide@2,4|curve@2,3
2|7|ramp@7,1 wall@4,4|bell tramp ramp|0|3.75,4|tramp@8,4^3
2|7|long@5,1< long@2,2< wall@0,5 wall@1,5 wall@2,5|fan curve belt|5|3.75,4.25|fan@0,3|fan@0,4
2|7|bell@8,2 wall@6,4 wall@7,4|rocket long magnet|1|4,4.75|rocket@8,3^3|long@5,3<
2|7|fan@8,1< wall@7,5|ramp wall curve|4|7.5,4.75|ramp@8,3<
2|7|fan@9,2< wall@4,4 wall@5,4 wall@6,4|slide wall bell|6|7.75,4.75|bell@2,4
2|7|ramp@7,1 wall@1,3 wall@2,3|ramp magnet fan|2|5.75,4.75|fan@9,4<
2|7|belt@6,2|curve tramp rocket|5|7.75,3.25|curve@8,3<|tramp@8,4^3
2|7|domino@5,2 wall@4,3 wall@5,3 wall@6,3|wall long bell|7|5.5,5.5|long@2,4|long@2,5
2|7|ramp@7,1|tramp magnet slide|1|5,4.25|tramp@8,4^3|tramp@8,5^3
2|7|bell@8,1|ramp belt curve|2|6.25,4.25|belt@6,4<
2|7|domino@6,2 wall@2,3|bell magnet rocket|0|6,3.75|rocket@3,4^2|rocket@5,3^3
2|7|fan@8,1<|wall rocket fan|3|9.25,4.25|fan@9,4<
2|7|fan@1,2 domino@6,1 wall@7,5 wall@8,5 wall@9,5|bell tramp slide|1|4.25,4.5|slide@5,3<
2|7|domino@5,1 wall@5,5 wall@6,5|ramp fan slide|4|4.75,5.25|ramp@2,5|ramp@2,4
2|7|fan@5,3 bell@8,2<|magnet tramp wall|5|5.5,4.75|magnet@5,4
2|7|belt@6,2 wall@4,4 wall@5,4 wall@6,4|curve long slide|2|7.5,5.25|long@5,5<
2|7|long@6,1< long@1,2< wall@3,3|curve tramp rocket|0|0.5,3.5|curve@4,3<|tramp@5,3^2
2|7|belt@7,1< ramp@5,2< wall@7,4 wall@8,4|magnet tramp belt|6|5,4.25|belt@2,4
2|7|domino@2,3 fan@9,1< wall@0,5 wall@1,5|long bell fan|7|1.5,3.75|fan@0,3|long@2,5
2|7|long@5,1|bell rocket belt|1|6.25,4|rocket@8,3^3|rocket@8,4^2
2|7|domino@4,1 fan@9,1<|ramp slide magnet|7|8,5.5|slide@2,3|slide@3,3
`.trim().split('\n');
