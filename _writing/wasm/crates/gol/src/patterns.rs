pub struct Pattern {
    pub name: &'static str,
    pub cells: &'static [(u32, u32)], // (row, col) offsets from the top-left corner
}

pub const PATTERNS: &[Pattern] = &[
    Pattern { name: "blinker", cells: &[(0, 0), (0, 1), (0, 2)] },
    Pattern { name: "glider", cells: &[(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)] },
    Pattern {
        name: "lwss",
        cells: &[(0, 1), (0, 4), (1, 0), (2, 0), (2, 4), (3, 0), (3, 1), (3, 2), (3, 3)],
    },
    Pattern { name: "r-pentomino", cells: &[(0, 1), (0, 2), (1, 0), (1, 1), (2, 1)] },
];

pub fn find(name: &str) -> Option<&'static Pattern> {
    PATTERNS.iter().find(|p| p.name == name)
}