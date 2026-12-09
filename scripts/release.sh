#!/usr/bin/env bash
# 用法：bun run release 1.2.0
# 檢查 → 同步三處版本號 → 提交 → 打標籤 → 推送。之後由 GitHub Actions 打包並發布。
set -euo pipefail
cd "$(dirname "$0")/.."

v="${1:-}"
[[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "用法：bun run release <主.次.修，例如 1.2.0>"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "工作目錄有未提交的修改，先處理掉"; exit 1; }
[ "$(git branch --show-current)" = "main" ] || { echo "請在 main 分支發版"; exit 1; }
git rev-parse "v$v" >/dev/null 2>&1 && { echo "標籤 v$v 已存在"; exit 1; }

echo "→ 檢查與測試"
bun run check
bun test tests
(cd src-tauri && cargo nextest run)

echo "→ 版本號改成 $v"
jq --arg v "$v" '.version = $v' package.json > package.json.tmp && mv package.json.tmp package.json
jq --arg v "$v" '.version = $v' src-tauri/tauri.conf.json > tc.tmp && mv tc.tmp src-tauri/tauri.conf.json
perl -0pi -e "s/^version = \"[0-9.]+\"/version = \"$v\"/m" src-tauri/Cargo.toml
(cd src-tauri && cargo update -p astro-chart --offline >/dev/null 2>&1 || cargo check >/dev/null)

git add -A
git diff --cached --quiet || git commit -m "發布 $v"
git tag -a "v$v" -m "星盤 $v"
git push origin main "v$v"
echo "✓ 已推送 v$v，Actions 正在打包：$(gh repo view --json url -q .url)/actions"
