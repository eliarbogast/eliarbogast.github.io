// Rust CA
use wasm_bindgen::prelude::*;
use std::fmt;
mod patterns;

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
    /// Stamp a list of (row, col) offsets with its corner at (top, left), visible coords.
    fn place(&mut self, cells: &[(u32, u32)], top: u32, left: u32) {
    for &(r, c) in cells {
        self.set_alive(top + r, left + c);
    }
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
    /// Place a named pattern. Returns false if the name is unknown.
    pub fn place_pattern(&mut self, name: &str, top: u32, left: u32) -> bool {
    let Some(p) = patterns::find(name) else {
        return false;
    };
    self.place(p.cells, top, left);
    true
}
    pub fn set_alive(&mut self, row: u32, col: u32) {
    if row >= self.height || col >= self.width {
        return; //ignore off grid
    }
    let idx = self.get_index(row + 1, col + 1);
    self.cells[idx] = Cell::Alive;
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
impl fmt::Display for Grid {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for line in self.cells.as_slice().chunks(self.stride as usize) {
            for &cell in line {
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

    #[test]
    fn corner_does_not_wrap() {
        let mut g = Grid::new(5, 5);
        g.set_alive(0, 0);
        assert_eq!(g.live_neighbors(5, 5), 0); // visible (4,4)
    }
    #[test]
    fn glider_moves_one_diagonal_every_four_steps() {
    let mut a = Grid::new(10, 10);
    a.place_pattern("glider", 1, 1);
    let mut b = Grid::new(10, 10);
    b.place_pattern("glider", 2, 2);
    for _ in 0..4 {
        a.step();
    }
    assert_eq!(a.cells, b.cells);
}

    #[test]
    fn unknown_pattern_is_rejected() {
    assert!(!Grid::new(5, 5).place_pattern("nope", 0, 0));
}
}

