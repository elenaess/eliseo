#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077

ready() {
  command -v node >/dev/null && command -v npm >/dev/null &&
    node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>=24||(major===22&&minor>=14)?0:1)' &&
    npm --version >/dev/null 2>&1
}

# NodeSource and other external Node packages already bundle npm.
# Installing Debian's separate npm package can force a downgrade.
base="$HOME/.plums-node"
if ! ready; then
  export PATH="$base/current/bin:$base/node_modules/.bin:$PATH"
fi
if ! ready; then
  case "$(uname -m)" in
    aarch64|arm64) arch=arm64 ;;
    x86_64|amd64) arch=x64 ;;
    *) echo "Arquitetura sem suporte neste instalador: $(uname -m)" >&2; exit 1 ;;
  esac
  if ! command -v curl >/dev/null || ! command -v xz >/dev/null || [[ ! -s /etc/ssl/certs/ca-certificates.crt ]]; then
    apt-get update
    apt-get install --no-remove -y ca-certificates curl xz-utils
  fi
  mkdir -p "$base"
  tmp=$(mktemp -d "$base/download.XXXXXXXX")
  trap 'rm -rf -- "$tmp"' EXIT
  (
    cd "$tmp"
    url=https://nodejs.org/dist/latest-v24.x
    curl -fsSL --retry 3 "$url/SHASUMS256.txt" -o sums
    grep -E "^[[:xdigit:]]{64}  node-v24[.][0-9]+[.][0-9]+-linux-${arch}[.]tar[.]xz$" sums >check
    [[ $(wc -l <check) -eq 1 ]]
    file=$(awk '{print $2}' check)
    curl -fsSL --retry 3 "$url/$file" -o "$file"
    sha256sum -c check
    tar -xJf "$file"
    dir=${file%.tar.xz}
    if [[ ! -d "$base/$dir" ]]; then mv "$dir" "$base/"; fi
    ln -sfnT "$base/$dir" "$base/current"
  )
  rm -rf -- "$tmp"
  trap - EXIT
  hash -r
  ready || { echo "Falha ao iniciar o Node 24 e o npm." >&2; exit 1; }
fi
echo "Node $(node -v) · npm $(npm -v)"
exec bash setup.sh "$@"
