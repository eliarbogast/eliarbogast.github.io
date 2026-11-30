// Rust CA
use wasm_bindgen::prelude::*;
use std::fmt;

pub mod patterns;
#[wasm_bindgen]
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cell {
    Dead = 0,
    Alive = 1,
}

#[wasm_bindgen]
pub struct Grid {
    width: u32,
    stride: u32,
    height: u32,
    cells: Vec<Cell>,
}

impl Grid {
    fn get_index(&self, row:u32, column:u32) -> usize{
        (row * self.stride + column) as usize
    }
    fn live_neighbors(&self,row:u32,column:u32) -> u8{
        let mut count = 0;
        for r in (row - 1)..=(row + 1){
            for c in (column - 1)..=(column + 1){
                if r == row && c == column {
                    continue;
                }
                count += self.cells[self.get_index(r, c)] as u8;
            }
        }
        count
    }

}

impl Default for Grid {
    fn default() -> Self {
        Self::new(64,64)
    }
}

#[wasm_bindgen] impl Grid{
    pub fn step(&mut self){
        let mut next = self.cells.clone();

        for row in 1..=self.height{
            for col in 1..=self.width{
                let ids = self.get_index(row, col);
                let cell = self.cells[ids];
                let live_neighbors = self.live_neighbors(row, col);
                //cell rules
                let next_cell = match (cell, live_neighbors){
                    (Cell::Alive, x) if x < 2 => Cell::Dead,
                    (Cell::Alive, 2) | (Cell::Alive, 3) => Cell::Alive,
                    (Cell::Alive, x) if x > 3 => Cell::Dead,
                    (Cell::Dead, 3) => Cell::Alive,
                    (otherwise, _) => otherwise,
                };
                next[ids] = next_cell;
            }
        }
        self.cells = next;
    }
    pub fn new(width :u32,height: u32) -> Grid {
    let stride = width+2;
    let cells = vec![Cell::Dead; (stride*(height+2)) as usize];
    Grid{
        width, stride, height, cells
    }
}

    pub fn set_alive(&mut self, row: u32, col: u32) {
    if row >= self.height || col >= self.width {
        return; //ignore off grid
    }
    let idx = self.get_index(row + 1, col + 1);
    self.cells[idx] = Cell::Alive;
}

    /// Stamp a plaintext pattern with its top-left corner at (top, left), visible coords.
    pub fn place(&mut self, art: &str, top: u32, left: u32) {
        for (r, c) in patterns::parse(art) {
            self.set_alive(top + r, left + c); // off-grid cells are ignored by set_alive
        }
    }

    /// Stamp a plaintext pattern in the middle of the grid.
    pub fn place_centered(&mut self, art: &str) {
        let (w, h) = patterns::extent(art);
        self.place(art, self.height.saturating_sub(h) / 2, self.width.saturating_sub(w) / 2);
    }

    /// A grid sized for a catalogue pattern, with the pattern centered.
    /// Returns None (undefined in JS) for an unknown name.
    pub fn from_pattern(name: &str) -> Option<Grid> {
        let p = patterns::find(name)?;
        let mut g = Grid::new(p.grid.0, p.grid.1);
        g.place_centered(p.art);
        Some(g)
    }

    pub fn clear(&mut self) {
        self.cells.fill(Cell::Dead);
    }

    pub fn population(&self) -> u32 {
        self.cells.iter().filter(|&&c| c == Cell::Alive).count() as u32
    }

    pub fn render(&self) -> String {
        self.to_string()
}
    pub fn width(&self) -> u32 {
        self.width
    }
    pub fn height(&self) -> u32 {
        self.height
    }
    pub fn stride(&self) -> u32 {
        self.stride
    }
    pub fn cells(&self) -> *const Cell {
        self.cells.as_ptr()
    }
}
/// Names of every catalogue pattern, for building the page.
#[wasm_bindgen]
pub fn pattern_names() -> Vec<String> {
    patterns::PATTERNS.iter().map(|p| p.name.to_string()).collect()
}

/// The plaintext drawing for a catalogue pattern, to pass to `Grid::place`.
#[wasm_bindgen]
pub fn pattern_art(name: &str) -> Option<String> {
    patterns::find(name).map(|p| p.art.to_string())
}

#[wasm_bindgen]
pub fn pattern_kind(name: &str) -> Option<String> {
    patterns::find(name).map(|p| p.kind.to_string())
}

impl fmt::Display for Grid {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        let stride = self.stride as usize;
        // skip the padding ring: rows 1..=height, cols 1..=width
        for line in self.cells.chunks(stride).skip(1).take(self.height as usize) {
            for &cell in &line[1..=self.width as usize] {
                let symbol: char = if cell == Cell::Dead { '◻' } else { '◼' };
                write!(f, "{}", symbol)?;
            }
            writeln!(f)?;
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn blinker() -> Grid {
        let mut g = Grid::new(5, 5);
        for c in 1..=3 {
            g.set_alive(2, c); // horizontal bar in the middle row
        }
        g
    }

    #[test]
    fn blinker_neighbor_counts() {
        let g = blinker();
        // live_neighbors takes PADDED coords: visible (2,2) is padded (3,3)
        assert_eq!(g.live_neighbors(3, 3), 2);
        assert_eq!(g.live_neighbors(2, 3), 3);
    }

    #[test]
    fn blinker_has_period_two() {
        let mut g = blinker();
        let start = g.cells.clone();
        g.step();
        assert_ne!(g.cells, start);
        g.step();
        assert_eq!(g.cells, start);
    }

    /// Oscillators come back to their starting state after `period` steps.
    #[test]
    fn oscillators_have_their_period() {
        for (name, period) in [("blinker", 2), ("toad", 2), ("beacon", 2), ("pulsar", 3)] {
            let mut g = Grid::from_pattern(name).unwrap();
            let start = g.cells.clone();
            for _ in 0..period {
                g.step();
            }
            assert_eq!(g.cells, start, "{name} should have period {period}");
        }
    }

    #[test]
    fn gun_emits_a_glider_every_30() {
        let mut g = Grid::from_pattern("gosper-gun").unwrap();
        assert_eq!(g.population(), 36);
        for _ in 0..30 {
            g.step();
        }
        assert_eq!(g.population(), 36 + 5);
    }

    #[test]
    fn display_hides_padding() {
        let g = Grid::new(3, 2);
        assert_eq!(g.to_string(), "◻◻◻\n◻◻◻\n");
    }

    /// Copy of the visible cells in a window (visible coords), for comparing runs.
    fn window(g: &Grid, top: u32, left: u32, w: u32, h: u32) -> Vec<Cell> {
        let mut out = Vec::new();
        for r in top..top + h {
            for c in left..left + w {
                out.push(g.cells[g.get_index(r + 1, c + 1)]);
            }
        }
        out
    }

    /// Run `art` centered in a view x view window surrounded by `margin` hidden cells.
    fn cropped_run(art: &str, view: u32, margin: u32, gens: u32) -> Vec<Vec<Cell>> {
        let mut g = Grid::new(view + 2 * margin, view + 2 * margin);
        g.place_centered(art);
        (0..gens)
            .map(|_| {
                let w = window(&g, margin, margin, view, view);
                g.step();
                w
            })
            .collect()
    }

    /// Nothing travels faster than 1 cell/generation, so a wall `margin` cells
    /// outside the view can't affect it for about 2*margin generations.
    #[test]
    fn margin_of_half_the_loop_keeps_the_view_exact() {
        let r = patterns::find("r-pentomino").unwrap().art;
        let gens = 100;
        let exact = cropped_run(r, 30, 200, gens);
        assert_eq!(cropped_run(r, 30, gens / 2 + 2, gens), exact);
        assert_ne!(cropped_run(r, 30, 3, gens), exact, "a tight wall should show up");
    }

    #[test]
    fn corner_does_not_wrap() {
        let mut g = Grid::new(5, 5);
        g.set_alive(0, 0);
        assert_eq!(g.live_neighbors(5, 5), 0); // visible (4,4)
    }
}

