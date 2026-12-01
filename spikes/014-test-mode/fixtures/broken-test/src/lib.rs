pub fn double(n: i32) -> i32 {
    let d = n * 2;
    d
}

#[cfg(test)]
mod tests {
    #[test]
    fn doubles() {
        let d: String = super::double(2);
        assert_eq!(d, "4");
    }
}
