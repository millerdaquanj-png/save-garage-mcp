export const MAX_VEHICLE_SHARE_BYTES = 1024 * 1024; // 1 MB spec limit

export type ShareCodeKind =
  | "outfit_v2"
  | "outfit_v1_legacy"
  | "car_studio_preset_v3"
  | "car_studio_preset_legacy"
  | "parked_vehicle_v2"
  | "parked_vehicle_legacy"
  | "unknown";

export interface ShareCodeValidationResult {
  valid: boolean;
  normalizedCode: string;
  kind: ShareCodeKind;
  character?: "lucia" | "jason" | "unknown";
  legacy: boolean;
  warnings: string[];
  errors: string[];
}

const SUSPICIOUS_PATTERNS: RegExp[] = [
  /powershell/i,
  /invoke-webrequest/i,
  /\biwr\b/i,
  /\birm\b/i,
  /\bcurl\b/i,
  /\bwget\b/i,
  /\bsh\s+-c\b/i,
  /https?:\/\//i,
  /[;|`$<>]/,
];

export function validateShareCode(rawCode: string): ShareCodeValidationResult {
  const trimmed = rawCode.trim();
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!trimmed) {
    return {
      valid: false,
      normalizedCode: "",
      kind: "unknown",
      legacy: false,
      warnings,
      errors: ["Share code is empty."],
    };
  }

  for (const pattern of SUSPICIOUS_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        valid: false,
        normalizedCode: trimmed,
        kind: "unknown",
        legacy: false,
        warnings: [
          "Security warning: Official Save Garage share codes never contain URLs, shell commands, or PowerShell scripts. Do not run commands pasted from comments or third-party links.",
        ],
        errors: ["Input contains disallowed shell or URL syntax."],
      };
    }
  }

  const normalized = trimmed.toUpperCase();

  if (!/^[A-Z0-9-]+$/.test(normalized)) {
    errors.push(
      "Share codes must contain only uppercase letters (A-Z), digits (0-9), and hyphens (-)."
    );
  }

  const segments = normalized.split("-").filter(Boolean);
  if (segments.length < 2) {
    errors.push("Share code must have a valid prefix and payload separated by hyphens.");
  }

  const prefix = segments[0] ?? "";
  let kind: ShareCodeKind = "unknown";
  let legacy = false;
  let character: "lucia" | "jason" | "unknown" | undefined;

  switch (prefix) {
    case "SG2": {
      kind = "outfit_v2";
      const second = segments[1];
      if (second === "L") {
        character = "lucia";
        if (segments.length < 3 || segments.slice(2).join("").length < 4) {
          errors.push("SG2-L outfit code is missing payload data after the character tag.");
        }
      } else if (second === "J") {
        character = "jason";
        if (segments.length < 3 || segments.slice(2).join("").length < 4) {
          errors.push("SG2-J outfit code is missing payload data after the character tag.");
        }
      } else {
        character = "unknown";
        warnings.push(
          "SG2 outfit codes typically specify a character segment (SG2-L-... for Lucia or SG2-J-... for Jason)."
        );
        if (segments.slice(1).join("").length < 4) {
          errors.push("SG2 outfit code payload is too short.");
        }
      }
      break;
    }
    case "SG1": {
      kind = "outfit_v1_legacy";
      legacy = true;
      character = segments[1] === "L" ? "lucia" : segments[1] === "J" ? "jason" : "unknown";
      warnings.push("Legacy SG1 outfit code — backward-compatible, though SG2- is preferred.");
      if (segments.slice(1).join("").length < 4) {
        errors.push("SG1 outfit code payload is too short.");
      }
      break;
    }
    case "SGP3": {
      kind = "car_studio_preset_v3";
      if (segments.slice(1).join("").length < 4) {
        errors.push("SGP3 Car Editor Studio preset payload is too short.");
      }
      break;
    }
    case "SGP2":
    case "SGP1": {
      kind = "car_studio_preset_legacy";
      legacy = true;
      warnings.push(
        `Legacy ${prefix} Car Editor Studio preset — backward-compatible, though SGP3- is the current format.`
      );
      if (segments.slice(1).join("").length < 4) {
        errors.push(`${prefix} preset payload is too short.`);
      }
      break;
    }
    case "SGV2": {
      kind = "parked_vehicle_v2";
      if (segments.slice(1).join("").length < 4) {
        errors.push("SGV2 parked vehicle code payload is too short.");
      }
      break;
    }
    case "SGV1": {
      kind = "parked_vehicle_legacy";
      legacy = true;
      warnings.push(
        "Legacy SGV1 parked vehicle code — backward-compatible, though SGV2- is preferred."
      );
      if (segments.slice(1).join("").length < 4) {
        errors.push("SGV1 payload is too short.");
      }
      break;
    }
    default: {
      errors.push(
        `Unrecognized prefix "${prefix}". Expected one of SG2-, SGP3-, SGV2- (or legacy SG1-, SGP1-, SGP2-, SGV1-).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    normalizedCode: normalized,
    kind,
    character,
    legacy,
    warnings,
    errors,
  };
}

export interface VehicleShareEntry {
  model: string;
  preset: string;
  name?: string;
  notes?: string;
}

export interface VehicleShareFile {
  format: "save-garage-vehicles";
  version: 1;
  vehicles: VehicleShareEntry[];
}

export interface VehicleShareValidationResult {
  valid: boolean;
  byteSize: number;
  vehicleCount: number;
  errors: string[];
  warnings: string[];
  parsed?: VehicleShareFile;
}

export function validateVehicleShareJson(
  rawJson: string
): VehicleShareValidationResult {
  const byteSize = Buffer.byteLength(rawJson, "utf8");
  const errors: string[] = [];
  const warnings: string[] = [];

  if (byteSize > MAX_VEHICLE_SHARE_BYTES) {
    errors.push(
      `File exceeds the 1 MB Save Garage limit (${byteSize} bytes > ${MAX_VEHICLE_SHARE_BYTES} bytes).`
    );
  }

  let data: unknown;
  try {
    data = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      byteSize,
      vehicleCount: 0,
      errors: [
        `Invalid UTF-8 JSON: ${err instanceof Error ? err.message : String(err)}`,
      ],
      warnings,
    };
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {
      valid: false,
      byteSize,
      vehicleCount: 0,
      errors: ["Root JSON value must be an object."],
      warnings,
    };
  }

  const obj = data as Record<string, unknown>;
  if (obj.format !== "save-garage-vehicles") {
    errors.push(
      `Invalid "format" field: expected "save-garage-vehicles", got ${JSON.stringify(obj.format)}.`
    );
  }
  if (obj.version !== 1) {
    errors.push(
      `Unsupported "version" field: expected 1, got ${JSON.stringify(obj.version)}.`
    );
  }
  if (!Array.isArray(obj.vehicles)) {
    errors.push('"vehicles" must be an array.');
  } else {
    if (obj.vehicles.length === 0) {
      warnings.push('"vehicles" array is empty.');
    }
    obj.vehicles.forEach((item, index) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        errors.push(`vehicles[${index}] must be an object.`);
        return;
      }
      const v = item as Record<string, unknown>;
      if (typeof v.model !== "string" || v.model.trim() === "") {
        errors.push(`vehicles[${index}].model must be a non-empty string.`);
      }
      if (typeof v.preset !== "string" || v.preset.trim() === "") {
        errors.push(`vehicles[${index}].preset must be a non-empty string.`);
      } else if (v.preset.trim().toUpperCase().startsWith("SG")) {
        const codeCheck = validateShareCode(v.preset);
        if (!codeCheck.valid) {
          warnings.push(
            `vehicles[${index}].preset looks like a Save Garage code but failed code validation: ${codeCheck.errors.join("; ")}`
          );
        }
      }
    });
  }

  const valid = errors.length === 0;
  return {
    valid,
    byteSize,
    vehicleCount: Array.isArray(obj.vehicles) ? obj.vehicles.length : 0,
    errors,
    warnings,
    parsed: valid ? (obj as unknown as VehicleShareFile) : undefined,
  };
}

export function buildVehicleShareJson(vehicles: VehicleShareEntry[]): string {
  const payload: VehicleShareFile = {
    format: "save-garage-vehicles",
    version: 1,
    vehicles: vehicles.map((v) => ({
      model: v.model.trim(),
      preset: v.preset.trim(),
      ...(v.name ? { name: v.name.trim() } : {}),
      ...(v.notes ? { notes: v.notes.trim() } : {}),
    })),
  };
  return JSON.stringify(payload, null, 2) + "\n";
}

export const FORMAT_SPEC = {
  shareCodes: {
    "SG2-L-...": "Lucia custom outfit share code (current v2 format)",
    "SG2-J-...": "Jason custom outfit share code (current v2 format)",
    "SGP3-...": "Car Editor Studio preset code (current v3 format)",
    "SGV2-...": "Parked vehicle share code (current v2 format)",
    legacy: ["SG1-", "SGV1-", "SGP1-", "SGP2-"],
  },
  vehicleShareFile: {
    extension: ".sgvehicle.json",
    encoding: "UTF-8 JSON",
    maxSizeBytes: MAX_VEHICLE_SHARE_BYTES,
    schema: {
      format: "save-garage-vehicles",
      version: 1,
      vehicles: [{ model: "<numeric or string model ID>", preset: "<preset string or SGP3 code>" }],
    },
  },
  securityNotice:
    "Official Save Garage never asks you to paste commands into Terminal, PowerShell, or your browser console. Only download Save Garage from savegarage.dev or github.com/NotHGM/save-garage.",
};
