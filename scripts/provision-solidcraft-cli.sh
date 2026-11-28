#!/usr/bin/env bash
set -euo pipefail

VERSION="${SOLIDCRAFT_VERSION:-0.51.1}"
SSH_HOST="${SOLIDCRAFT_SSH_HOST:-}"
WHEEL_URL="https://github.com/tangency-labs/solidcraft/releases/download/v${VERSION}/solidcraft-${VERSION}-py3-none-manylinux_2_35_x86_64.whl"

install_solidcraft_script() {
  cat <<'INSTALL_EOF'
set -euo pipefail
VERSION="$1"
INSTALL_DIR="$2"
TARGET_BIN="$3"
WHEEL_URL="$4"

mkdir -p "${INSTALL_DIR}"

if [ -x "${TARGET_BIN}" ]; then
  CURRENT="$("${TARGET_BIN}" --version 2>/dev/null || true)"
  if [ "${CURRENT}" = "solidcraft-cli ${VERSION}" ]; then
    echo "[provision] Already installed and verified: ${CURRENT} at ${TARGET_BIN}"
    ls -lh "${TARGET_BIN}"
    exit 0
  fi
fi

TMP_DIR="$(mktemp -d "${INSTALL_DIR}/.sc-install-XXXXXX")"
trap 'rm -rf "${TMP_DIR}"' EXIT

echo "[provision] Downloading wheel to ${TMP_DIR}..."
curl -fsSL -o "${TMP_DIR}/solidcraft.whl" "${WHEEL_URL}"

python3 - "${TMP_DIR}/solidcraft.whl" "${TMP_DIR}" "${TARGET_BIN}" <<'PY_EOF'
import os, shutil, sys, zipfile

whl_path, tmp_dir, target_bin = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(whl_path) as zf:
    match = [n for n in zf.namelist() if n.endswith("solidcraft-cli")]
    if not match:
        raise SystemExit("solidcraft-cli binary not found in wheel")
    extracted = zf.extract(match[0], tmp_dir)
    tmp_target = target_bin + ".new"
    shutil.copy2(extracted, tmp_target)
    os.chmod(tmp_target, 0o755)
    os.replace(tmp_target, target_bin)
PY_EOF

VERIFIED="$("${TARGET_BIN}" --version)"
if [ "${VERIFIED}" != "solidcraft-cli ${VERSION}" ]; then
  echo "[provision] ERROR: expected 'solidcraft-cli ${VERSION}', got '${VERIFIED}'" >&2
  exit 1
fi

echo "[provision] Installed and verified: ${VERIFIED}"
ls -lh "${TARGET_BIN}"
INSTALL_EOF
}

if [ -n "${SSH_HOST}" ]; then
  REMOTE_DIR="${SOLIDCRAFT_REMOTE_DIR:-$HOME/.local/bin}"
  REMOTE_BIN="${SOLIDCRAFT_REMOTE_BIN:-${REMOTE_DIR}/solidcraft-cli}"
  echo "[provision] Remote target: ${SSH_HOST}:${REMOTE_BIN} (SolidCraft v${VERSION})"
  install_solidcraft_script | ssh -o BatchMode=yes -o ConnectTimeout=10 -- "${SSH_HOST}" bash -s -- "${VERSION}" "${REMOTE_DIR}" "${REMOTE_BIN}" "${WHEEL_URL}"
else
  LOCAL_DIR="${SOLIDCRAFT_INSTALL_DIR:-${HOME}/.local/bin}"
  LOCAL_BIN="${SOLIDCRAFT_CLI:-${LOCAL_DIR}/solidcraft-cli}"
  echo "[provision] Local target: ${LOCAL_BIN} (SolidCraft v${VERSION})"
  install_solidcraft_script | bash -s -- "${VERSION}" "${LOCAL_DIR}" "${LOCAL_BIN}" "${WHEEL_URL}"
fi
