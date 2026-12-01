pub fn double(n: i32) -> i32 {
    let d = n * 2;
    d
}

#[cfg(test)]
mod tests {
    #[test]
    fn formats() {
        let mut buffer = itoa::Buffer::new();
        let s = buffer.format(super::double(2));
        assert_eq!(s, "4");
    }
}
