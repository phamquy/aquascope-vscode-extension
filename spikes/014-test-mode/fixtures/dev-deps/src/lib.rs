pub fn join(parts: Vec<String>) -> String {
    let mut out = String::new();
    for p in parts.iter() {
        out.push_str(p);
    }
    out
}

pub struct Unit;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn joins_json() {
        let v: Vec<String> = serde_json::from_str(r#"["a", "b"]"#).unwrap();
        let s = join(v);
        let r = &s;
        assert_eq!(r, "ab");
    }

    #[tokio::test]
    async fn joins_async() {
        let parts = vec![String::from("a")];
        let s = join(parts);
        let r = &s;
        assert_eq!(r, "a");
    }
}
