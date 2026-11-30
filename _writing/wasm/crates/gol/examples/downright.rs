use gol::Grid;
use std::{thread, time::Duration};

fn main() {
    let mut grid = Grid::new(20, 20);
    // glider heading down-right
    for (r, c) in [(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)] {
        grid.set_alive(r, c);
    }

    print!("\x1B[2J"); // clear the screen once
    for generation in 0..100 {
        print!("\x1B[H"); // cursor to top-left; redraw in place
        println!("generation {generation}");
        print!("{grid}");
        thread::sleep(Duration::from_millis(100));
        grid.step();
    }
}