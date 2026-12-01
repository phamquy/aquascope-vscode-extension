fn greet(name: String) -> String {
    let mut s = name;
    s.push('!');
    s
}

fn main() {
    println!("{}", greet(String::from("hi")));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn greets() {
        let name = String::from("a");
        let out = greet(name);
        let r = &out;
        assert_eq!(r, "a!");
    }
}
