import GObject from "gi://GObject";
import { execAsync, subprocess } from "ags/process";
import GLib from "gi://GLib";
import TimeService from "./TimeService";
import Config from "../conf/Config";
import { TimerManager } from "../TimerManager";

const NightLightServiceProperties = {
    'night-light-enabled': GObject.ParamSpec.boolean(
        'night-light-enabled', 'Night Light Enabled', 'Whether night light is enabled',
        GObject.ParamFlags.READWRITE, false,
    ),
    'color-temperature': GObject.ParamSpec.int(
        'color-temperature', 'Color Temperature', 'Color temperature in Kelvin',
        GObject.ParamFlags.READWRITE, 1000, 10000, 3500,
    ),
    'night-light-mode': GObject.ParamSpec.string(
        'night-light-mode', 'Night Light Mode', 'Mode of night light',
        GObject.ParamFlags.READWRITE, 'off',
    ),
    'schedule-enabled': GObject.ParamSpec.boolean(
        'schedule-enabled', 'Schedule Enabled', 'Whether the night-light schedule is enabled',
        GObject.ParamFlags.READWRITE, false,
    ),
    'night-light-schedule': GObject.ParamSpec.string(
        'night-light-schedule', 'Night Light Schedule', 'Night light schedule',
        GObject.ParamFlags.READWRITE, '20:00-07:00',
    ),
    'is-night-time': GObject.ParamSpec.boolean(
        'is-night-time', 'Is Night Time', 'Whether it is currently night time',
        GObject.ParamFlags.READABLE, false,
    ),
};

class InternalNightLightService extends GObject.Object {
    static instance: InternalNightLightService;

    static get_default() {
        if (!this.instance) this.instance = new InternalNightLightService();
        return this.instance;
    }

    public night_light_enabled = false;
    public color_temperature = 3500;
    public night_light_mode = 'off';
    public schedule_enabled = false;
    public night_light_schedule = '20:00-07:00';

    private _is_night_time = false;
    private wlsunsetProcess: any = null;
    private wlsunsetTemperature: number | null = null;
    private wlsunsetSchedule: string | null = null;
    private readonly timers = new TimerManager();
    private readonly timeService = TimeService.get_default();

    constructor() {
        super();

        this.loadPreferences();
        Config.Subscribe(() => this.loadPreferences());

        void this.resetColorTemperature();
        this.checkNightLightSchedule();

        this.timers.repeat(60 * 1000, () => {
            this.checkNightLightSchedule();
            return true;
        });

        this.timeService.connect('notify::time', () => {
            this.checkNightLightSchedule();
        });
    }

    get is_night_time() {
        return this._is_night_time;
    }

    private checkNightLightSchedule() {
        if (!this.schedule_enabled) {
            if (this.night_light_mode === 'auto') {
                this.night_light_mode = 'off';
                this.night_light_enabled = false;
                this.notify('night-light-mode');
                this.notify('night-light-enabled');
                this.resetColorTemperature();
            }
            return;
        }

        if (this.night_light_mode === 'off') {
            this.disableNightLight();
            return;
        }

        const now = GLib.DateTime.new_now_local();
        const currentTime = now.get_hour() * 60 + now.get_minute();

        const [startStr, endStr] = this.night_light_schedule.split('-');
        const [startHour, startMinute] = startStr.split(':').map(Number);
        const [endHour, endMinute] = endStr.split(':').map(Number);
        const startTime = startHour * 60 + startMinute;
        const endTime = endHour * 60 + endMinute;

        const isNight = startTime > endTime
            ? currentTime >= startTime || currentTime < endTime
            : currentTime >= startTime && currentTime < endTime;

        if (isNight !== this._is_night_time) {
            this._is_night_time = isNight;
            this.notify('is-night-time');
        }

        if (this.schedule_enabled && this.night_light_mode === 'auto') {
            if (this.night_light_enabled !== isNight) {
                this.night_light_enabled = isNight;
                this.notify('night-light-enabled');
            }
            this.updateNightLightState();
        }
    }

    setNightLightEnabled(enabled: boolean) {
        if (enabled) this.enableNightLight();
        else this.disableNightLight();
    }

    getNightLightEnabled() {
        return this.night_light_enabled;
    }

    enableNightLight() {
        this.schedule_enabled = false;
        this.notify('schedule-enabled');
        this.night_light_mode = 'on';
        this.night_light_enabled = true;
        this.notify('night-light-mode');
        this.notify('night-light-enabled');
        this.updateNightLightState();

        Config.SetNightLightPreferences({
            mode: 'on',
            enabled: true,
            schedule_enabled: false,
        });
    }

    disableNightLight() {
        this.schedule_enabled = false;
        Config.SetNightLightPreferences({
            enabled: false,
            mode: 'off',
            schedule_enabled: false,
        });
        this.notify('schedule-enabled');
        this.night_light_mode = 'off';
        this.night_light_enabled = false;
        this.notify('night-light-mode');
        this.notify('night-light-enabled');
        this.resetColorTemperature();
    }

    toggleNightLight() {
        this.setNightLightEnabled(!this.night_light_enabled);
    }

    setColorTemperature(temperature: number) {
        this.color_temperature = Math.max(1000, Math.min(10000, temperature));
        Config.SetNightLightPreferences({ temperature: this.color_temperature });
        this.notify('color-temperature');
        this.updateNightLightState();
    }

    setNightLightTemperature(temperature: number) {
        this.setColorTemperature(temperature);
    }

    getNightLightTemperature() {
        return this.color_temperature;
    }

    setNightLightMode(mode: string) {
        if (!['off', 'on', 'auto'].includes(mode)) return;

        this.night_light_mode = mode;
        this.schedule_enabled = mode === 'auto';
        Config.SetNightLightPreferences({
            mode,
            enabled: mode === 'on',
            schedule_enabled: mode === 'auto',
        });
        this.notify('night-light-mode');
        this.notify('schedule-enabled');

        if (mode === 'on') {
            this.night_light_enabled = true;
            this.notify('night-light-enabled');
        } else if (mode === 'off') {
            this.night_light_enabled = false;
            this.notify('night-light-enabled');
        } else {
            this.night_light_enabled = this._is_night_time;
            this.notify('night-light-enabled');
        }

        this.updateNightLightState();
    }

    getNightLightMode() {
        return this.night_light_mode;
    }

    setNightLightSchedule(schedule: string) {
        this.night_light_schedule = schedule;
        Config.SetNightLightPreferences({ schedule });
        this.notify('night-light-schedule');
        this.checkNightLightSchedule();
    }

    getNightLightSchedule() {
        return this.night_light_schedule;
    }

    setScheduleEnabled(enabled: boolean) {
        this.schedule_enabled = enabled;

        if (enabled) {
            this.night_light_mode = 'auto';
            this.night_light_enabled = false;
            Config.SetNightLightPreferences({
                enabled: false,
                mode: 'auto',
                schedule_enabled: true,
            });
            this.notify('night-light-mode');
            this.notify('schedule-enabled');
            this.notify('night-light-enabled');
            this.checkNightLightSchedule();
        } else {
            this.night_light_mode = 'off';
            this.night_light_enabled = false;
            Config.SetNightLightPreferences({
                enabled: false,
                mode: 'off',
                schedule_enabled: false,
            });
            this.notify('night-light-mode');
            this.notify('schedule-enabled');
            this.notify('night-light-enabled');
            void this.resetColorTemperature();
        }
    }

    getScheduleEnabled() {
        return this.schedule_enabled;
    }

    setScheduleStart(time: string) {
        const [, end] = this.night_light_schedule.split('-');
        this.setNightLightSchedule(`${time}-${end}`);
    }

    getScheduleStart() {
        return this.night_light_schedule.split('-')[0];
    }

    setScheduleStop(time: string) {
        const [start] = this.night_light_schedule.split('-');
        this.setNightLightSchedule(`${start}-${time}`);
    }

    getScheduleStop() {
        return this.night_light_schedule.split('-')[1];
    }

    private updateNightLightState() {
        const shouldBeActive = this.night_light_mode === 'on'
            || (this.night_light_mode === 'auto'
                && this.night_light_enabled
                && this._is_night_time);

        if (shouldBeActive) {
            void this.applyColorTemperature(this.color_temperature);
        } else {
            void this.resetColorTemperature();
        }
    }

    private async applyColorTemperature(temperature: number) {
        try {
            const [start, end] = this.night_light_schedule.split('-');
            const activeSchedule = this.night_light_mode === 'auto'
                ? `${end}-${start}`
                : '23:59-00:00';

            if (this.wlsunsetProcess
                && this.wlsunsetTemperature === temperature
                && this.wlsunsetSchedule === activeSchedule) {
                return;
            }

            await execAsync(['pkill', '-x', 'wlsunset']).catch(() => null);

            const highTemperature = temperature >= 6500
                ? temperature + 1
                : 6500;

            const sunrise = this.night_light_mode === 'auto' ? end : '23:59';
            const sunset = this.night_light_mode === 'auto' ? start : '00:00';

            this.wlsunsetProcess = subprocess([
                'wlsunset',
                '-t', String(temperature),
                '-T', String(highTemperature),
                '-S', sunrise,
                '-s', sunset,
                '-d', '0',
            ]);

            this.wlsunsetTemperature = temperature;
            this.wlsunsetSchedule = activeSchedule;
        } catch (error) {
            console.warn('Failed to apply Wlsunset color temperature:', error);
        }
    }

    private async resetColorTemperature() {
        try {
            this.wlsunsetProcess = null;
            await execAsync(['pkill', '-x', 'wlsunset']).catch(() => null);
            this.wlsunsetTemperature = null;
            this.wlsunsetSchedule = null;
        } catch (error) {
            console.warn('Failed to reset Wlsunset:', error);
        }
    }

    private loadPreferences() {
        const temperature = Config.GetNightLightTemperature();
        const mode = Config.GetNightLightMode();
        const scheduleEnabled = Config.GetNightLightScheduleEnabled();
        const schedule = Config.GetNightLightSchedule();

        this.color_temperature = Math.max(1000, Math.min(10000, temperature));
        this.night_light_mode = ['off', 'on', 'auto'].includes(mode) ? mode : 'off';
        this.schedule_enabled = scheduleEnabled && this.night_light_mode === 'auto';
        this.night_light_schedule = /^\d{2}:\d{2}-\d{2}:\d{2}$/.test(schedule)
            ? schedule
            : '20:00-07:00';

        if (this.night_light_mode === 'on') {
            this.night_light_enabled = Config.GetNightLightEnabled();
        } else {
            this.night_light_enabled = false;
        }

        this.notify('color-temperature');
        this.notify('night-light-mode');
        this.notify('schedule-enabled');
        this.notify('night-light-schedule');
        this.notify('night-light-enabled');
        this.updateNightLightState();
    }
}

export default GObject.registerClass(
    { Properties: NightLightServiceProperties },
    InternalNightLightService,
) as unknown as typeof InternalNightLightService;