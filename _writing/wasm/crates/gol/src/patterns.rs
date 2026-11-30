//! Pattern catalogue in LifeWiki "plaintext" format: `O` = alive, `.` = dead,
//! lines starting with `!` are comments. You can paste new patterns straight
//! from LifeWiki's "Plaintext" download link.

pub struct Pattern {
    pub name: &'static str,
    pub kind: &'static str,
    /// Suggested grid size (width, height) so the pattern has room to do its thing.
    pub grid: (u32, u32),
    pub art: &'static str,
}

pub const PATTERNS: &[Pattern] = &[
    Pattern { name: "blinker", kind: "oscillator (p2)", grid: (9, 9), art: "OOO" },
    Pattern { name: "toad", kind: "oscillator (p2)", grid: (10, 10), art: "\
.OOO
OOO." },
    Pattern { name: "beacon", kind: "oscillator (p2)", grid: (10, 10), art: "\
OO..
OO..
..OO
..OO" },
    Pattern { name: "pulsar", kind: "oscillator (p3)", grid: (19, 19), art: "\
..OOO...OOO..
.............
O....O.O....O
O....O.O....O
O....O.O....O
..OOO...OOO..
.............
..OOO...OOO..
O....O.O....O
O....O.O....O
O....O.O....O
.............
..OOO...OOO.." },
    Pattern { name: "glider", kind: "spaceship", grid: (24, 24), art: "\
.O.
..O
OOO" },
    Pattern { name: "lwss", kind: "spaceship", grid: (32, 16), art: "\
.O..O
O....
O...O
OOOO." },
    Pattern { name: "r-pentomino", kind: "methuselah", grid: (64, 64), art: "\
.OO
OO.
.O." },
    Pattern { name: "gosper-gun", kind: "gun", grid: (48, 36), art: "\
........................O...........
......................O.O...........
............OO......OO............OO
...........O...O....OO............OO
OO........O.....O...OO..............
OO........O...O.OO....O.O...........
..........O.....O.......O...........
...........O...O....................
............OO......................" },
];

pub fn find(name: &str) -> Option<&'static Pattern> {
    PATTERNS.iter().find(|p| p.name == name)
}

/// Live-cell offsets (row, col) relative to the pattern's top-left corner.
pub fn parse(art: &str) -> Vec<(u32, u32)> {
    art.lines()
        .filter(|l| !l.starts_with('!'))
        .enumerate()
        .flat_map(|(r, line)| {
            line.chars()
                .enumerate()
                .filter(|&(_, ch)| ch == 'O' || ch == '*')
                .map(move |(c, _)| (r as u32, c as u32))
        })
        .collect()
}

/// (width, height) of the pattern's bounding box.
pub fn extent(art: &str) -> (u32, u32) {
    let rows: Vec<&str> = art.lines().filter(|l| !l.starts_with('!')).collect();
    let w = rows.iter().map(|l| l.chars().count()).max().unwrap_or(0);
    (w as u32, rows.len() as u32)
}
