import hashlib
import json
import pathlib
import sys

def verify(root, manifest):
    root = pathlib.Path(root).resolve()
    for name, expected in manifest["files"].items():
        path = root / name
        if path.is_symlink() or not path.is_file() or path.resolve().parent != root:
            raise ValueError("Missing or unsafe file: " + name)
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        if actual != expected:
            raise ValueError("Integrity mismatch: " + name)
    for path in root.iterdir():
        if path.is_symlink() or path.suffix in {".bin", ".pt", ".pth", ".pkl", ".pickle"}:
            raise ValueError("Unsafe model artifact: " + path.name)
        if path.suffix == ".py" and path.name not in manifest["files"]:
            raise ValueError("Unaudited Python source: " + path.name)
    print("Audited source hashes verified; weights and dependencies require separate verification")

if __name__ == "__main__":
    with open(sys.argv[2], encoding="utf-8") as f:
        verify(sys.argv[1], json.load(f))
