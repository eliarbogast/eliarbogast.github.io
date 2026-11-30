//! Terminal viewer for any catalogue pattern:
//!   cargo run --example play -- glider
//!   cargo run --example play -- pulsar 200      (generations)
//!   cargo run --example play -- list
use gol::{patterns, Grid};
use std::{env, thread, time::Duration};

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let name = args.first().map(String::as_str).unwrap_or("glider");
    let generations: u32 = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(100);

    let Some(mut grid) = Grid::from_pattern(name) else {
        eprintln!("patterns:");
        for p in patterns::PATTERNS {
            eprintln!("  {:<12} {}", p.name, p.kind);
        }
        return;
    };

    print!("\x1B[2J");
    for generation in 0..generations {
        print!("\x1B[H");
        println!("{name}  generation {generation}  population {}", grid.population());
        print!("{grid}");
        thread::sleep(Duration::from_millis(100));
        grid.step();
    }
}
