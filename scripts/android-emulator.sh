#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
sdk_dir="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
avd_name="${REFFER_ME_AVD:-RefferMe_API35}"
metro_port="${REFFER_ME_METRO_PORT:-8081}"
adb_bin="$sdk_dir/platform-tools/adb"
emulator_bin="$sdk_dir/emulator/emulator"
log_dir="${XDG_CACHE_HOME:-$HOME/.cache}/reffer-me"

if [[ ! -x "$adb_bin" || ! -x "$emulator_bin" ]]; then
  echo "Android SDK tools were not found at $sdk_dir. Set ANDROID_HOME to your SDK."
  exit 1
fi

export ANDROID_HOME="$sdk_dir"
export ANDROID_SDK_ROOT="$sdk_dir"
export PATH="$sdk_dir/platform-tools:$sdk_dir/emulator:$PATH"
mkdir -p "$log_dir"
"$adb_bin" start-server >/dev/null

emulator_serial() {
  "$adb_bin" devices | awk '$1 ~ /^emulator-/ && $2 == "device" { print $1; exit }'
}

serial="$(emulator_serial)"
if [[ -z "$serial" ]]; then
  if ! "$emulator_bin" -list-avds | grep -Fxq "$avd_name"; then
    echo "Virtual phone $avd_name is missing. Create it in Android Studio Device Manager."
    exit 1
  fi
  echo "Starting $avd_name..."
  # The user service keeps the window alive when this launcher terminal exits.
  # RAM snapshots are disabled; installed apps and their disk data remain saved.
  if [[ "$avd_name" == "RefferMe_API35" ]] && command -v systemctl >/dev/null &&
      [[ "$(systemctl --user show reffer-me-emulator.service -p LoadState --value 2>/dev/null)" == "loaded" ]]; then
    systemctl --user start reffer-me-emulator.service
  else
    nohup env QT_QPA_PLATFORM=xcb "$emulator_bin" -avd "$avd_name" \
      -memory 2048 -cores 2 -no-boot-anim -no-snapshot \
      >"$log_dir/emulator.log" 2>&1 </dev/null &
  fi
fi

boot_deadline=$((SECONDS + 180))
until [[ -n "$serial" ]] && [[ "$("$adb_bin" -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; do
  if (( SECONDS >= boot_deadline )); then
    echo "The virtual phone did not finish booting. See $log_dir/emulator.log."
    exit 1
  fi
  sleep 2
  serial="$(emulator_serial)"
done

if ! "$adb_bin" -s "$serial" shell pm path host.exp.exponent 2>/dev/null | grep -q '^package:'; then
  echo "Expo Go is missing on $serial. Start Expo and press a once to install it."
  exit 1
fi

cd "$project_dir"
if [[ "$(curl -fsS --max-time 2 "http://127.0.0.1:$metro_port/status" 2>/dev/null || true)" == "packager-status:running" ]]; then
  echo "Opening the running Expo project on $serial..."
  "$adb_bin" -s "$serial" shell am start -a android.intent.action.VIEW \
    -d "exp://10.0.2.2:$metro_port" -p host.exp.exponent
  exit 0
fi

if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  set +u
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm use --silent
  set -u
fi
echo "Starting Expo for the Android emulator. Keep this terminal open."
exec npx expo start --android --port "$metro_port"
