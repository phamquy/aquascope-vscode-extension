pub fn shout(word: String) -> String {
    let mut out = word;
    out.push('!');
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> String {
        let word = String::from("hey");
        word
    }

    #[test]
    fn shouts() {
        let word = sample();
        let loud = shout(word);
        let r = &loud;
        assert_eq!(r, "hey!");
    }
}
