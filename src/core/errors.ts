export interface DiagnosticStep {
  order: number;
  title: string;
  detail: string;
  consolePath?: string;
}

export interface ErrorCatalogEntry {
  id: string;
  codes: string[];
  title: string;
  severity: "critical" | "high" | "medium";
  summary: string;
  rootCauses: string[];
  steps: DiagnosticStep[];
  prevention: string[];
  keywords: string[];
}

export const ERROR_CATALOG: ErrorCatalogEntry[] = [
  {
    id: "CE-120064-3",
    codes: ["CE-120064-3"],
    title: "PS5 didn't take the save (nothing to transfer)",
    severity: "high",
    summary:
      "The PS5 read the incoming Save Garage save list and stopped before transferring any files because a GTA VI save already exists on Console Storage (or PS Plus Auto-Sync immediately restored one).",
    rootCauses: [
      "An existing Grand Theft Auto VI save file is still present in PS5 Console Storage, so the PS5 Data Transfer utility skips overwriting it.",
      "PS Plus Auto-Sync for GTA VI is still enabled and automatically re-downloaded the cloud save right after you deleted the local copy.",
      "GTA VI was still running or suspended in the background while deleting or transferring save data.",
      "A mismatch between the active PSN profile on the PS5 and the save slot being transferred.",
    ],
    steps: [
      {
        order: 1,
        title: "Verify you have a local backup on your computer first",
        detail:
          "Before deleting anything on the PS5, confirm your original clean save is safely backed up in Save Garage (or via create_save_backup).",
      },
      {
        order: 2,
        title: "Close Grand Theft Auto VI completely",
        detail:
          "Press the PS button, highlight Grand Theft Auto VI, press Options, and select Close Game so no save files remain locked.",
      },
      {
        order: 3,
        title: "Turn off PS Plus Auto-Sync for GTA VI BEFORE deleting",
        detail:
          "Disable Auto-Sync first so PlayStation Plus does not immediately pull the old save back down from the cloud.",
        consolePath:
          "Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Sync Saved Data > Auto-Sync Saved Data > Grand Theft Auto VI (Off)",
      },
      {
        order: 4,
        title: "Delete the existing GTA VI save from PS5 Console Storage",
        detail:
          "Remove the local console save so the PS5 sees an open target for the incoming Data Transfer.",
        consolePath:
          "Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Upload or Delete from Console Storage > Delete > Grand Theft Auto VI",
      },
      {
        order: 5,
        title: "Keep Save Garage open and restart Data Transfer on the PS5",
        detail:
          "Confirm in Save Garage that you deleted the console save, keep the Save Garage transfer page open, then start Data Transfer again on the PS5.",
        consolePath:
          "Settings > System > System Software > Data Transfer > Save Garage > Start Transfer",
      },
    ],
    prevention: [
      "Always disable PS Plus Auto-Sync for GTA VI before starting a Save Garage session.",
      "Keep a separate clean manual save archived on your computer and optionally on a secondary PS5 user profile for testing.",
    ],
    keywords: [
      "ce-120064-3",
      "nothing to transfer",
      "no data to transfer",
      "didn't take the save",
      "didnt take the save",
      "file 0 of",
      "stopped before any file",
      "auto-sync",
      "already exists",
    ],
  },
  {
    id: "CE-107174-0",
    codes: ["CE-107174-0"],
    title: "PlayStation cloud copy / cloud streaming refused",
    severity: "medium",
    summary:
      "PlayStation cloud servers rejected a modified save during cloud upload or cloud streaming (such as PS Portal cloud streaming), even though the save loads locally on console hardware.",
    rootCauses: [
      "Sony's cloud storage validation rejects modified or save-edited files when syncing to cloud-streaming infrastructure.",
      "Attempting to upload an edited Story Mode save to PS Plus Cloud Storage instead of keeping it local.",
    ],
    steps: [
      {
        order: 1,
        title: "Keep edited saves local to Console Storage",
        detail:
          "Play your edited GTA VI Story Mode save directly from PS5 Console Storage rather than via PlayStation Cloud Streaming.",
      },
      {
        order: 2,
        title: "Leave PS Plus Auto-Sync off while using edited saves",
        detail:
          "Prevent repeated cloud sync errors and avoid overwriting your clean cloud backup with an edited save.",
        consolePath:
          "Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Sync Saved Data > Auto-Sync Saved Data",
      },
      {
        order: 3,
        title: "Restore a clean original save if you need cloud sync back",
        detail:
          "Use Save Garage's 'Put the originals back' option (or restore_save_backup) to return to an unedited save before re-enabling cloud sync.",
      },
    ],
    prevention: [
      "Only upload unedited clean saves to PS Plus Cloud Storage.",
      "Use local Save Garage backups for modified Story Mode saves.",
    ],
    keywords: [
      "ce-107174-0",
      "cloud",
      "portal",
      "streaming",
      "upload refused",
      "cloud sync failed",
    ],
  },
  {
    id: "NW-LAN-DISCOVERY",
    codes: ["NW-102307-3", "NW-102216-2", "NW-LAN"],
    title: "PS5 cannot find Save Garage or transfer stalls on LAN",
    severity: "high",
    summary:
      "The PS5 cannot discover the local Save Garage instance during Data Transfer or loses connection mid-transfer due to network isolation, firewall rules, or VPN routing.",
    rootCauses: [
      "Computer and PS5 are on different subnets (e.g. Guest Wi-Fi, 2.4GHz isolated VLAN, mobile hotspot, or router AP isolation).",
      "Windows network profile is set to Public instead of Private, or macOS/Windows firewall blocks local discovery ports.",
      "An active VPN or proxy on the computer is intercepting local LAN traffic.",
    ],
    steps: [
      {
        order: 1,
        title: "Verify both devices are on the exact same home network",
        detail:
          "Connect both your computer and PS5 to the same router/LAN (avoid guest Wi-Fi networks and client/AP isolation).",
      },
      {
        order: 2,
        title: "Disconnect any active VPN on your computer",
        detail:
          "Temporarily pause VPN clients (WireGuard, NordVPN, Tailscale exit nodes, corporate VPNs) during the local transfer.",
      },
      {
        order: 3,
        title: "Check firewall & network profile settings",
        detail:
          "On Windows, set your network profile to Private and allow Save Garage through Windows Defender Firewall. On macOS, allow incoming local network connections for Save Garage in System Settings > Privacy & Security > Local Network.",
      },
      {
        order: 4,
        title: "Restart Save Garage and re-scan on the PS5",
        detail:
          "Keep the Save Garage transfer screen open in the foreground and reopen Data Transfer on the PS5.",
        consolePath:
          "Settings > System > System Software > Data Transfer",
      },
    ],
    prevention: [
      "Run preflight_transfer_check before starting a transfer to confirm your active private LAN interface.",
      "Prefer wired Ethernet or the same main Wi-Fi SSID for both devices.",
    ],
    keywords: [
      "nw-",
      "cannot find",
      "not showing",
      "doesn't appear",
      "doesnt appear",
      "network",
      "wifi",
      "firewall",
      "vpn",
      "timeout",
      "connection lost",
      "lan",
    ],
  },
  {
    id: "SAVE-LOAD-FAILURE",
    codes: ["SAVE-CORRUPT", "LOAD-CRASH"],
    title: "Edited save crashes or fails to load in GTA VI Story Mode",
    severity: "critical",
    summary:
      "An experimental edit (such as incompatible NPC model swaps, malformed outfit slots, or out-of-range sliders) caused GTA VI to fail when loading the modified save.",
    rootCauses: [
      "Experimental character/NPC swaps or unsupported clothing combinations conflicting with the current game patch.",
      "Interrupted transfer or partial write leaving an inconsistent save slot.",
    ],
    steps: [
      {
        order: 1,
        title: "Do not panic — your original files remain on your computer",
        detail:
          "Save Garage keeps immutable local copies of your downloaded saves, and save-garage-mcp stores SHA-256 verified snapshots.",
      },
      {
        order: 2,
        title: "Restore your clean backup",
        detail:
          "Use Save Garage's 'Put the originals back' / 'Undo all edits' option, or call restore_save_backup to restore a verified clean snapshot.",
      },
      {
        order: 3,
        title: "Delete the broken save on PS5 and transfer the clean backup",
        detail:
          "Delete the GTA VI save from PS5 Console Storage (with Auto-Sync off) and run Data Transfer again to restore the clean copy.",
        consolePath:
          "Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Upload or Delete from Console Storage > Delete",
      },
      {
        order: 4,
        title: "Re-apply edits incrementally",
        detail:
          "Apply one category of edit at a time (e.g., wardrobe items separately from NPC model swaps) so you can isolate which edit triggered the crash.",
      },
    ],
    prevention: [
      "Always run create_save_backup before applying experimental wardrobe, body slider, or NPC swap edits.",
      "Test experimental edits on a secondary PS5 user profile when possible.",
    ],
    keywords: [
      "corrupt",
      "crash",
      "won't load",
      "wont load",
      "infinite loading",
      "black screen",
      "failed to load",
      "undo",
      "originals back",
    ],
  },
];

export interface DiagnosticContext {
  filesTransferred?: number;
  totalFiles?: number;
  autoSyncDisabled?: boolean;
  deletedConsoleSave?: boolean;
}

export interface DiagnosticMatch {
  entry: ErrorCatalogEntry;
  confidence: "exact" | "high" | "possible";
  matchedSignals: string[];
  contextualWarnings: string[];
}

export function diagnosePs5Error(
  query: string,
  context: DiagnosticContext = {}
): DiagnosticMatch[] {
  const normalized = query.trim().toLowerCase();
  const matches: DiagnosticMatch[] = [];

  for (const entry of ERROR_CATALOG) {
    const signals: string[] = [];
    let exactCodeMatch = false;

    for (const code of entry.codes) {
      if (normalized.includes(code.toLowerCase())) {
        exactCodeMatch = true;
        signals.push(`Matched error code ${code}`);
      }
    }

    for (const kw of entry.keywords) {
      if (normalized.includes(kw)) {
        signals.push(`Matched symptom "${kw}"`);
      }
    }

    // Special contextual detection for "File 0 of N" stalls
    if (
      entry.id === "CE-120064-3" &&
      context.filesTransferred === 0 &&
      typeof context.totalFiles === "number" &&
      context.totalFiles > 0
    ) {
      signals.push(
        `Transfer stalled at File 0 of ${context.totalFiles} before any file was received`
      );
    }

    if (signals.length > 0) {
      const contextualWarnings: string[] = [];
      if (entry.id === "CE-120064-3") {
        if (context.autoSyncDisabled === false) {
          contextualWarnings.push(
            "PS Plus Auto-Sync is still ON — disable it BEFORE deleting the console save, or PS Plus will restore the old save immediately."
          );
        }
        if (context.deletedConsoleSave === false) {
          contextualWarnings.push(
            "Existing GTA VI save on PS5 Console Storage has not been deleted yet — this is the primary blocker for CE-120064-3."
          );
        }
        if (
          context.deletedConsoleSave === true &&
          context.autoSyncDisabled !== true
        ) {
          contextualWarnings.push(
            "You deleted the console save, but if Auto-Sync was not disabled first, PS Plus likely re-downloaded it in the background. Double-check Console Storage now."
          );
        }
      }

      matches.push({
        entry,
        confidence: exactCodeMatch
          ? "exact"
          : signals.length >= 2
            ? "high"
            : "possible",
        matchedSignals: signals,
        contextualWarnings,
      });
    }
  }

  const rank = { exact: 3, high: 2, possible: 1 };
  matches.sort((a, b) => {
    const diff = rank[b.confidence] - rank[a.confidence];
    if (diff !== 0) return diff;
    return b.matchedSignals.length - a.matchedSignals.length;
  });

  return matches;
}
