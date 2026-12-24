import os from "node:os";
import { listSaveBackups } from "./backups.js";

export interface LanInterfaceInfo {
  name: string;
  address: string;
  netmask: string;
  isPrivateLan: boolean;
  possibleVpn: boolean;
}

export interface PreflightCheckItem {
  id: string;
  status: "pass" | "warn" | "fail";
  message: string;
  action?: string;
}

export interface PreflightReport {
  verdict: "READY" | "ACTION_REQUIRED";
  lanInterfaces: LanInterfaceInfo[];
  backupCount: number;
  latestBackupAt?: string;
  checks: PreflightCheckItem[];
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  return false;
}

function looksLikeVpnInterface(name: string, ip: string): boolean {
  const lower = name.toLowerCase();
  if (
    lower.startsWith("utun") ||
    lower.startsWith("tun") ||
    lower.startsWith("wg") ||
    lower.includes("tailscale") ||
    lower.includes("nord") ||
    lower.includes("wireguard") ||
    lower.includes("vpn")
  ) {
    return true;
  }
  // CGNAT range often used by Tailscale/ZeroTier
  if (ip.startsWith("100.")) return true;
  return false;
}

export function inspectLanInterfaces(): LanInterfaceInfo[] {
  const nets = os.networkInterfaces();
  const result: LanInterfaceInfo[] = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== "IPv4" || info.internal) continue;
      result.push({
        name,
        address: info.address,
        netmask: info.netmask,
        isPrivateLan: isPrivateIpv4(info.address),
        possibleVpn: looksLikeVpnInterface(name, info.address),
      });
    }
  }

  return result;
}

export async function runTransferPreflight(options: {
  direction: "ps5-to-pc" | "pc-to-ps5";
  gameClosed?: boolean;
  autoSyncDisabled?: boolean;
  consoleSaveDeleted?: boolean;
  sameNetworkConfirmed?: boolean;
  backupRoot?: string;
}): Promise<PreflightReport> {
  const lanInterfaces = inspectLanInterfaces();
  const backups = await listSaveBackups(options.backupRoot);
  const checks: PreflightCheckItem[] = [];

  // 1. Local LAN interface check
  const activePrivateLan = lanInterfaces.filter(
    (i) => i.isPrivateLan && !i.possibleVpn
  );
  if (activePrivateLan.length === 0) {
    checks.push({
      id: "lan-interface",
      status: "fail",
      message: "No active private IPv4 LAN interface detected on this machine.",
      action:
        "Connect your computer to the same home router/Wi-Fi as your PS5 before starting Data Transfer.",
    });
  } else {
    checks.push({
      id: "lan-interface",
      status: "pass",
      message: `Detected private LAN interface(s): ${activePrivateLan
        .map((i) => `${i.name} (${i.address})`)
        .join(", ")}.`,
    });
  }

  // 2. VPN warning
  const vpnIfaces = lanInterfaces.filter((i) => i.possibleVpn);
  if (vpnIfaces.length > 0) {
    checks.push({
      id: "vpn-detected",
      status: "warn",
      message: `Detected possible VPN tunnel interface(s): ${vpnIfaces
        .map((i) => `${i.name} (${i.address})`)
        .join(", ")}.`,
      action:
        "Temporarily disconnect VPN clients if your PS5 cannot discover Save Garage on LAN.",
    });
  }

  // 3. Local backup check
  if (options.direction === "pc-to-ps5") {
    if (backups.length === 0) {
      checks.push({
        id: "local-backup",
        status: "warn",
        message: "No managed SHA-256 backups found in save-garage-mcp yet.",
        action:
          "Run create_save_backup on your clean Save Garage save folder before deleting your PS5 console save.",
      });
    } else {
      checks.push({
        id: "local-backup",
        status: "pass",
        message: `Found ${backups.length} managed backup(s); latest snapshot created ${backups[0].createdAt}.`,
      });
    }
  }

  // 4. Console readiness checks
  if (options.gameClosed === false) {
    checks.push({
      id: "game-closed",
      status: "fail",
      message: "GTA VI is reported as still open on the PS5.",
      action: "Close Grand Theft Auto VI completely before deleting or transferring save data.",
    });
  } else if (options.gameClosed === undefined) {
    checks.push({
      id: "game-closed",
      status: "warn",
      message: "Confirm Grand Theft Auto VI is completely closed on the PS5.",
    });
  } else {
    checks.push({
      id: "game-closed",
      status: "pass",
      message: "Grand Theft Auto VI is closed on the PS5.",
    });
  }

  if (options.direction === "pc-to-ps5") {
    if (options.autoSyncDisabled === false) {
      checks.push({
        id: "auto-sync",
        status: "fail",
        message: "PS Plus Auto-Sync is still enabled for GTA VI.",
        action:
          "Disable Auto-Sync BEFORE deleting your console save (Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Sync Saved Data > Auto-Sync Saved Data).",
      });
    } else if (options.autoSyncDisabled === undefined) {
      checks.push({
        id: "auto-sync",
        status: "warn",
        message: "Confirm PS Plus Auto-Sync for GTA VI is turned OFF.",
        action:
          "Disable Auto-Sync before deleting the console save to prevent CE-120064-3.",
      });
    } else {
      checks.push({
        id: "auto-sync",
        status: "pass",
        message: "PS Plus Auto-Sync is disabled for GTA VI.",
      });
    }

    if (options.consoleSaveDeleted === false) {
      checks.push({
        id: "console-save-deleted",
        status: "fail",
        message: "Existing GTA VI save is still on PS5 Console Storage.",
        action:
          "Delete the GTA VI save from Console Storage (Settings > Saved Data and Game/App Settings > Saved Data (PS5) > Upload or Delete from Console Storage > Delete) so the PS5 does not stop with CE-120064-3.",
      });
    } else if (options.consoleSaveDeleted === undefined) {
      checks.push({
        id: "console-save-deleted",
        status: "warn",
        message: "Confirm the old GTA VI save has been deleted from PS5 Console Storage.",
      });
    } else {
      checks.push({
        id: "console-save-deleted",
        status: "pass",
        message: "Old GTA VI save has been cleared from PS5 Console Storage.",
      });
    }
  }

  if (options.sameNetworkConfirmed === false) {
    checks.push({
      id: "same-network",
      status: "fail",
      message: "PS5 and computer are not confirmed on the same home network.",
      action: "Connect both to the same non-guest router network.",
    });
  }

  const hasFail = checks.some((c) => c.status === "fail");
  return {
    verdict: hasFail ? "ACTION_REQUIRED" : "READY",
    lanInterfaces,
    backupCount: backups.length,
    latestBackupAt: backups[0]?.createdAt,
    checks,
  };
}
