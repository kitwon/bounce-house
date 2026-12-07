# Real-device surface — USB, pairing, syslog and hands

Loaded from `../SKILL.md` when the target is a physical iPhone or iPad. The page work — target selection,
tab ownership, the passive journal, reversible probes, the WebKit protocol, and the teardown — lives in
`../SKILL.md` and applies unchanged here. Read the [workflow contract](../../go-pikachu/references/contract.md)
first; it owns authority and evidence labels. Commands in this file are relative to the skill directory.

## macOS device discovery

`idevice_id -l` lists USB devices and `idevice_id -n` lists network devices. An empty `system_profiler SPUSBDataType` report is not conclusive: compare it with `ioreg -p IOUSB -l -w 0`, `idevice_id`, pairing validation, and `xcrun devicectl list devices`. Record command paths, versions, exit codes, and diagnostics before changing trust or pairing. An empty `idevice_id` result means that libimobiledevice listed no USB UDID; it does not establish why.

Device discovery can change between commands. The preflight checks device information and pairing after listing the UDID and reports the failing command's diagnostic. `idevicepair validate` output such as `No device found` means the device query failed during validation; it does not prove the pairing record is absent. Confirm that the device is still present before considering any pairing action.

Missing host tools:

```sh
brew install libimobiledevice ios-webkit-debug-proxy
```

## When a physical-device check returns exit 4 — a human must act on the iPhone or iPad

1. Unlock the iPhone/iPad and keep it unlocked.
2. Open the page in Safari and leave it in the **foreground**.
3. Enable **Settings → Apps → Safari → Advanced → Web Inspector**. Apple requires it, and it is the usual cause.
4. If iOS asks to trust this Mac, accept on the device.

A target is **transient** — it can disappear when the page is backgrounded, the screen locks, or an inspection session ends. Starting the proxy again can rediscover a still-foreground page; repeated restarts will not fix a device-side condition. Do not retry in a loop: report which step is outstanding.

An empty `[]` target list can be transient while the proxy starts. Preflight checks up to six times for a target before returning exit 4. A persistent empty list does not identify whether Safari is backgrounded, locked, or has Web Inspector disabled. If `idevicepair validate` already passes, focus on the foreground page and Web Inspector state instead of repeating trust steps.

The proxy may list a page even when its WebKit Inspector socket no longer replies. A `/json` target is discovery evidence, not proof that Runtime evaluation works. Run one inspector client at a time for each page; concurrent clients can claim the same proxy page and close each other's sockets. If evaluation times out, stop concurrent inspector clients and verify the page is still foregrounded before one bounded reconnect.

## Device-side logs beyond the page console

The page console and the in-page fallback are in `../SKILL.md#getting-webkit-logs-on-ios` and are the first stop on both surfaces. Everything below needs a physical device.

### Device syslog — WebKit processes, crashes, networking

```sh
idevicesyslog -u <UDID> | grep -E 'com\.apple\.WebKit|MobileSafari'
idevicesyslog -u <UDID> pidlist                       # running processes
idevicesyslog -u <UDID> archive /tmp/dev.tar --age-limit 10m
```

- **Extremely noisy** — roughly 30,000 lines in 8 seconds on an idle device. Always pipe through a filter; never capture unfiltered output into context.
- Process names to grep: `com.apple.WebKit.WebContent` (page rendering), `com.apple.WebKit.Networking`, `com.apple.WebKit.GPU`, `MobileSafari`. Line shape: `Oct 16 23:34:06 MobileSafari(Network)[25750] <Debug>: ...`.
- **`<private>` means iOS redacted the value.** URLs, identifiers, and user data are hidden unless a logging configuration profile enables private data for that subsystem, so syslog is not a substitute for the console domain — reach for it for process lifecycle, sandbox denials, and crashes.
- GUI equivalent, no root needed: open Console.app, select the connected device, click **Start**, and filter by `WebContent` or `com.apple.WebKit`.

### Apple log collection (richer, needs root)

```sh
sudo log collect --device-udid <UDID> --last 5m --output /tmp/dev.logarchive
log show --archive /tmp/dev.logarchive --last 5m --predicate 'process CONTAINS "WebKit"'

xcrun devicectl diagnose            # full diagnostic bundle
```

Without root this fails with `log: Must be root to collect logs from attached device` — ask the operator to run it, or use Console.app. The archive is queryable with predicates, which the syslog stream is not.

### Crash reports

```sh
idevicecrashreport -u <UDID> -k /tmp/crashes
```

On the device: **Settings → Privacy & Security → Analytics & Improvements → Analytics Data**, then look for `WebContent` or `com.apple.WebKit.*`. This is where jetsam kills and WebKit process crashes surface; they rarely appear anywhere else.

## Driving real device input

Device input must come from a human finger; desktop emulation and Playwright's WebKit build are not device evidence. Instrument instead: install the [passive journal](../SKILL.md#passive-input-journal), have the operator perform the gesture, and read the recorded events back. Keep probes passive — no `preventDefault`, no style writes, no method patching — until the trace is captured, and remove each listener using its saved target, event type, and function when finished.

iOS sequences a scroll takeover as `pointercancel` → `touchend` → scroll-snap → `scrollend`, so input release commonly arrives **while the track is still moving**. Any code that finalizes state on pointerup alone reads a stale position.

## Real-device failure modes

The shared table in `../SKILL.md#failure-modes` covers the proxy and protocol rows. These are the device-specific ones.

| Symptom | Cause | Fix |
|---|---|---|
| `idevice_id -l` lists no USB UDID | libimobiledevice listed no USB device; the cause is not established by that result alone | Compare IORegistry, `usbmuxd`, `devicectl`, pairing status, and command resolution before attributing it to the cable or trust |
| `idevicepair validate` reports `No device found` | The device disappeared during pairing validation | Check IORegistry and `idevice_id` once; treat it as a device-query failure, not missing trust |
| Pairing validation fails with another diagnostic | The pairing record could not be validated | Read the captured diagnostic; pair only after confirming the intended host record is missing and iOS asks to trust this Mac |
| Physical proxy log says `Could not start com.apple.webinspector! Error code: -17` | Lockdown returned `PASSWORD_PROTECTED` while starting the inspector service | If pairing validation passed, unlock the device with its passcode, keep Safari foreground, and rerun once; do not re-pair |
| Physical device paired, `/json` stays empty after the bounded poll | No inspectable target was exposed; the page may be backgrounded, locked, or have Web Inspector disabled | Unlock and foreground Safari, then confirm Web Inspector is enabled |
