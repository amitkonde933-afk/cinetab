#!/usr/bin/env python3
"""Fetch real local PNG favicons for all starter bookmarks into extension/assets/favicons/
and generate extension/js/favicons.js so icons load instantaneously offline with zero
external network requests at runtime."""
import json
import os
import re
import ssl
import subprocess
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(ROOT, "extension", "js", "config.js")
OUT_DIR = os.path.join(ROOT, "extension", "assets", "favicons")
MAP_PATH = os.path.join(ROOT, "extension", "js", "favicons.js")


def slugify_host(host):
    return re.sub(r"[^a-z0-9]+", "-", host.lower().replace("www.", "")).strip("-")


def fetch_url(url, ctx):
    res = subprocess.run(
        [
            "curl", "-fsSL", "--max-time", "12",
            "-A", "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
            "-w", "\n%{content_type}",
            url,
        ],
        capture_output=True,
    )
    if res.returncode != 0 or not res.stdout:
        raise RuntimeError(f"curl failed: {res.returncode}")
    idx = res.stdout.rfind(b"\n")
    if idx == -1:
        return res.stdout, ""
    return res.stdout[:idx], res.stdout[idx + 1:].decode("utf-8", "ignore").strip()


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    ctx = ssl.create_default_context()

    with open(CONFIG_PATH, encoding="utf-8") as f:
        text = f.read()

    pairs = re.findall(r"\['[^']+',\s*'([^']+)',\s*'(https?://[^']+)'\]", text)
    print(f"Found {len(pairs)} starter bookmarks.")

    mapping = {}
    failures = []
    seen_slugs = set()

    for title, url in pairs:
        parsed = urllib.parse.urlparse(url)
        host = parsed.netloc.lower()
        clean_host = host[4:] if host.startswith("www.") else host
        slug = slugify_host(host)
        if slug in seen_slugs:
            mapping[clean_host] = f"assets/favicons/{slug}.png"
            continue
        seen_slugs.add(slug)

        out_path = os.path.join(OUT_DIR, f"{slug}.png")
        candidates = [
            f"https://www.google.com/s2/favicons?domain_url={urllib.parse.quote(url, safe='')}&sz=64",
            f"https://www.google.com/s2/favicons?domain={urllib.parse.quote(host, safe='')}&sz=64",
            f"https://icons.duckduckgo.com/ip3/{host}.ico",
        ]

        data = None
        used = ""
        ctype = ""
        for cand in candidates:
            try:
                raw, ct = fetch_url(cand, ctx)
                if raw and len(raw) >= 150:
                    data = raw
                    used = cand
                    ctype = ct
                    break
            except Exception as e:
                continue

        if not data:
            failures.append((title, url))
            print(f"[FAIL] {title:22s} {url}")
            continue

        tmp_path = out_path + ".tmp"
        with open(tmp_path, "wb") as wf:
            wf.write(data)

        # Normalize to PNG if server returned ICO/WebP/JPEG using macOS sips
        is_png = data[:8] == b"\x89PNG\r\n\x1a\n"
        if is_png:
            os.replace(tmp_path, out_path)
        else:
            res = subprocess.run(
                ["sips", "-s", "format", "png", tmp_path, "--out", out_path],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
            if res.returncode != 0 or not os.path.exists(out_path):
                failures.append((title, url))
                print(f"[CONV-FAIL] {title:22s} {ctype} ({len(data)}B)")
                continue

        size = os.path.getsize(out_path)
        mapping[clean_host] = f"assets/favicons/{slug}.png"
        flag = " [SMALL?]" if size < 450 else ""
        print(f"[OK]   {title:22s} {clean_host:28s} {size:6d} B{flag}")

    js = (
        "// Auto-generated local favicon bundle for instant, offline icons (zero network requests).\n"
        "// Maps normalized hostnames (lowercase, without leading 'www.') to bundled PNG assets.\n"
        "export const BUNDLED_FAVICONS = "
        + json.dumps(dict(sorted(mapping.items())), indent=2)
        + ";\n\n"
        "export function getBundledFavicon(rawUrl) {\n"
        "  try {\n"
        "    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\\./, '');\n"
        "    if (BUNDLED_FAVICONS[host]) return BUNDLED_FAVICONS[host];\n"
        "    // Check parent domain fallback (e.g. docs.github.com -> github.com)\n"
        "    const parts = host.split('.');\n"
        "    for (let i = 1; i < parts.length - 1; i++) {\n"
        "      const parent = parts.slice(i).join('.');\n"
        "      if (BUNDLED_FAVICONS[parent]) return BUNDLED_FAVICONS[parent];\n"
        "    }\n"
        "  } catch {\n"
        "    // ignore invalid URLs\n"
        "  }\n"
        "  return '';\n"
        "}\n"
    )
    with open(MAP_PATH, "w", encoding="utf-8") as f:
        f.write(js)

    total_kb = sum(
        os.path.getsize(os.path.join(OUT_DIR, fn))
        for fn in os.listdir(OUT_DIR)
        if fn.endswith(".png")
    ) / 1024
    print(f"\nDone: {len(mapping)} icons saved ({total_kb:.1f} KB total), {len(failures)} failures.")
    if failures:
        print("Failures:", failures)


if __name__ == "__main__":
    main()
