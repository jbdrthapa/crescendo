import GLib from 'gi://GLib';
import Gio from "gi://Gio";
import Utils from "../Utils";

export interface NightLightPreferences {
    enabled: boolean;
    temperature: number;
    mode: string;
    schedule_enabled: boolean;
    schedule: string;
}

export interface CrescendoConfig {
    open_weather_api_key: string;
    open_weather_city_code: string;
    measurement_units: string;
    dock_launchers: string[];
    wallpaper_path: string;
    wallpaper_fit: string;

    night_light_enabled: boolean;
    night_light_temperature: number;
    night_light_mode: string;
    night_light_schedule_enabled: boolean;
    night_light_schedule: string;
}

const defaultConfig: CrescendoConfig = {
    open_weather_api_key: "",
    open_weather_city_code: "",
    measurement_units: "metric",
    dock_launchers: [],
    wallpaper_path: "",
    wallpaper_fit: "fullscreen",

    night_light_enabled: false,
    night_light_temperature: 3500,
    night_light_mode: "off",
    night_light_schedule_enabled: false,
    night_light_schedule: "20:00-07:00",
};

let cachedConfig: CrescendoConfig | null = null;
let monitor: Gio.FileMonitor | null = null;
const configListeners = new Set<() => void>();

function normalizeWallpaperPath(path: string): string {
    if (!path) return "";

    let resolved = path;
    if (path === "~") {
        resolved = GLib.get_home_dir();
    } else if (path.startsWith("~/")) {
        resolved = GLib.build_filenamev([GLib.get_home_dir(), path.slice(2)]);
    } else if (!GLib.path_is_absolute(path)) {
        resolved = GLib.build_filenamev([Utils.GetPicturesDirectory(), path]);
    }

    resolved = GLib.canonicalize_filename(resolved, null);
    const picturesDir = GLib.canonicalize_filename(Utils.GetPicturesDirectory(), null);
    const picturesPrefix = `${picturesDir}/`;

    if (resolved.startsWith(picturesPrefix)) {
        return resolved.slice(picturesPrefix.length);
    }

    return resolved;
}

const configPath = GLib.build_filenamev([
    GLib.get_home_dir(),
    ".config",
    "crescendo",
    "conf",
    "crescendo.json",
]);

function resolveWallpaperPath(path: string): string {
    if (!path) return "";

    if (GLib.path_is_absolute(path) || path.startsWith("~/")) {
        return normalizeWallpaperPath(path);
    }

    return normalizeWallpaperPath(path);
}

function loadConfig(): void {
    const [ok, bytes] = GLib.file_get_contents(configPath);
    if (!ok) {
        cachedConfig = { ...defaultConfig, dock_launchers: [] };
        return;
    }

    try {
        const parsed = JSON.parse(new TextDecoder().decode(bytes)) as any;
        const weather = parsed.weather ?? {};
        const units = parsed.units ?? {};
        const dock = parsed.dock ?? {};
        const wallpaper = parsed.wallpaper ?? {};
        const nightLight = parsed.night_light ?? {};

        cachedConfig = {
            open_weather_api_key:
                typeof weather.open_weather_api_key === "string" ? weather.open_weather_api_key : defaultConfig.open_weather_api_key,
            open_weather_city_code:
                typeof weather.open_weather_city_code === "string" ? weather.open_weather_city_code : defaultConfig.open_weather_city_code,
            measurement_units:
                typeof units.measurement_units === "string" ? units.measurement_units : defaultConfig.measurement_units,
            dock_launchers:
                Array.isArray(dock.launchers)
                    ? dock.launchers.filter((launcher: unknown): launcher is string => typeof launcher === "string")
                    : [],
            wallpaper_path:
                typeof wallpaper.path === "string" ? resolveWallpaperPath(wallpaper.path) : defaultConfig.wallpaper_path,
            wallpaper_fit:
                typeof wallpaper.fit === "string" ? wallpaper.fit : defaultConfig.wallpaper_fit,

            night_light_enabled:
                typeof nightLight.enabled === "boolean" ? nightLight.enabled : defaultConfig.night_light_enabled,
            night_light_temperature:
                typeof nightLight.temperature === "number" ? nightLight.temperature : defaultConfig.night_light_temperature,
            night_light_mode:
                typeof nightLight.mode === "string" ? nightLight.mode : defaultConfig.night_light_mode,
            night_light_schedule_enabled:
                typeof nightLight.schedule_enabled === "boolean" ? nightLight.schedule_enabled : defaultConfig.night_light_schedule_enabled,
            night_light_schedule:
                typeof nightLight.schedule === "string" ? nightLight.schedule : defaultConfig.night_light_schedule,
        };
    } catch (error) {
        print(`crescendo config parse error: ${error}`);
        cachedConfig = { ...defaultConfig, dock_launchers: [] };
    }
}

function reloadConfig(): CrescendoConfig | null {
    loadConfig();
    return cachedConfig;
}

function notifyConfigListeners(): void {
    for (const listener of configListeners) {
        listener();
    }
}

function saveConfig(): boolean {
    if (!cachedConfig) return false;

    try {
        const organizedConfig = {
            weather: {
                open_weather_api_key: cachedConfig.open_weather_api_key,
                open_weather_city_code: cachedConfig.open_weather_city_code,
            },
            units: {
                measurement_units: cachedConfig.measurement_units,
            },
            dock: {
                launchers: cachedConfig.dock_launchers,
            },
            wallpaper: {
                path: cachedConfig.wallpaper_path,
                fit: cachedConfig.wallpaper_fit,
            },
            night_light: {
                enabled: cachedConfig.night_light_enabled,
                temperature: cachedConfig.night_light_temperature,
                mode: cachedConfig.night_light_mode,
                schedule_enabled: cachedConfig.night_light_schedule_enabled,
                schedule: cachedConfig.night_light_schedule,
            },
        };
        const jsonString = JSON.stringify(organizedConfig, null, 4);
        const bytes = new TextEncoder().encode(jsonString);
        const ok = GLib.file_set_contents(configPath, bytes);
        if (ok) notifyConfigListeners();
        return ok;
    } catch (error) {
        print(`crescendo config save error: ${error}`);
        return false;
    }
}

function setupWatcher(): void {
    const file = Gio.File.new_for_path(configPath);

    monitor = file.monitor_file(Gio.FileMonitorFlags.NONE, null);

    monitor.connect("changed", (_monitor, _file, _otherFile, eventType) => {
        if (eventType === Gio.FileMonitorEvent.CHANGES_DONE_HINT ||
            eventType === Gio.FileMonitorEvent.CHANGED ||
            eventType === Gio.FileMonitorEvent.CREATED) {
            loadConfig();
            for (const listener of configListeners) {
                listener();
            }
        }
    });
}

setupWatcher();
loadConfig();

export function GetOpenWeatherAPIKey(): string {
    return cachedConfig?.open_weather_api_key ?? "";
}

export function GetOpenWeatherCityCode(): string {
    return cachedConfig?.open_weather_city_code ?? "";
}

export function GetMeasurementUnits(): string {
    return cachedConfig?.measurement_units ?? defaultConfig.measurement_units;
}

export function GetDockLaunchers(): string[] {
    return cachedConfig?.dock_launchers ?? [];
}

export function GetWallpaperPath(): string {
    const path = cachedConfig?.wallpaper_path ?? "";
    if (!path) return "";

    if (path === "~") return GLib.get_home_dir();
    if (path.startsWith("~/")) {
        return GLib.build_filenamev([GLib.get_home_dir(), path.slice(2)]);
    }
    if (GLib.path_is_absolute(path)) return path;

    return GLib.build_filenamev([Utils.GetPicturesDirectory(), path]);
}

export function GetWallpaperFit(): string {
    return cachedConfig?.wallpaper_fit ?? defaultConfig.wallpaper_fit;
}

export function GetNightLightEnabled(): boolean {
    return cachedConfig?.night_light_enabled ?? defaultConfig.night_light_enabled;
}

export function GetNightLightTemperature(): number {
    return cachedConfig?.night_light_temperature ?? defaultConfig.night_light_temperature;
}

export function GetNightLightMode(): string {
    return cachedConfig?.night_light_mode ?? defaultConfig.night_light_mode;
}

export function GetNightLightScheduleEnabled(): boolean {
    return cachedConfig?.night_light_schedule_enabled ?? defaultConfig.night_light_schedule_enabled;
}

export function GetNightLightSchedule(): string {
    return cachedConfig?.night_light_schedule ?? defaultConfig.night_light_schedule;
}

export function SetMeasurementUnits(measurementUnits: string): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.measurement_units = measurementUnits;
        saveConfig();
    } catch (error) {
        print(`Failed to set measurement units: ${error}`);
    }
}

export function SetWallpaperPath(path: string): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.wallpaper_path = normalizeWallpaperPath(path);
        saveConfig();
    } catch (error) {
        print(`Failed to set wallpaper path: ${error}`);
    }
}

export function SetWallpaperFit(fit: string): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.wallpaper_fit = fit;
        saveConfig();
    } catch (error) {
        print(`Failed to set wallpaper fit: ${error}`);
    }
}

export function SetNightLightEnabled(enabled: boolean): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.night_light_enabled = enabled;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light enabled: ${error}`);
    }
}

export function SetNightLightTemperature(temperature: number): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.night_light_temperature = temperature;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light temperature: ${error}`);
    }
}

export function SetNightLightMode(mode: string): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.night_light_mode = mode;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light mode: ${error}`);
    }
}

export function SetNightLightScheduleEnabled(enabled: boolean): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.night_light_schedule_enabled = enabled;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light schedule enabled: ${error}`);
    }
}

export function SetNightLightSchedule(schedule: string): void {
    if (!reloadConfig()) return;

    try {
        cachedConfig!.night_light_schedule = schedule;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light schedule: ${error}`);
    }
}

export interface NightLightPreferencesPatch {
    enabled?: boolean;
    temperature?: number;
    mode?: string;
    schedule_enabled?: boolean;
    schedule?: string;
}

export function SetNightLightPreferences(preferences: NightLightPreferencesPatch): void {
    if (!reloadConfig()) return;

    try {
        if (preferences.enabled !== undefined) cachedConfig!.night_light_enabled = preferences.enabled;
        if (preferences.temperature !== undefined) cachedConfig!.night_light_temperature = preferences.temperature;
        if (preferences.mode !== undefined) cachedConfig!.night_light_mode = preferences.mode;
        if (preferences.schedule_enabled !== undefined) cachedConfig!.night_light_schedule_enabled = preferences.schedule_enabled;
        if (preferences.schedule !== undefined) cachedConfig!.night_light_schedule = preferences.schedule;
        saveConfig();
    } catch (error) {
        print(`Failed to set night light preferences: ${error}`);
    }
}

export function Subscribe(listener: () => void): () => void {
    configListeners.add(listener);
    return () => configListeners.delete(listener);
}

const Config = {
    GetOpenWeatherAPIKey,
    GetOpenWeatherCityCode,
    GetMeasurementUnits,
    GetDockLaunchers,
    GetWallpaperPath,
    GetWallpaperFit,
    GetNightLightEnabled,
    GetNightLightTemperature,
    GetNightLightMode,
    GetNightLightScheduleEnabled,
    GetNightLightSchedule,
    SetMeasurementUnits,
    SetWallpaperPath,
    SetWallpaperFit,
    SetNightLightEnabled,
    SetNightLightTemperature,
    SetNightLightMode,
    SetNightLightScheduleEnabled,
    SetNightLightSchedule,
    SetNightLightPreferences,
    Subscribe,
};

export default Config;