import Gtk from "gi://Gtk?version=4.0";
import NightLightService from "../../services/NightLightService";

export function NightLightSettings() {
    const nightLightService = NightLightService.get_default();

    const box = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 10,
    });

    const toggleBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    toggleBox.append(new Gtk.Label({
        label: "Night Light",
        halign: Gtk.Align.START,
        hexpand: true,
    }));

    const toggleSwitch = new Gtk.Switch({
        active: nightLightService.night_light_enabled,
        halign: Gtk.Align.END,
    });
    toggleSwitch.connect("notify::active", () => {
        nightLightService.setNightLightEnabled(toggleSwitch.active);
    });
    toggleBox.append(toggleSwitch);

    const temperatureBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    temperatureBox.append(new Gtk.Label({
        label: "Color Temperature:",
        halign: Gtk.Align.START,
    }));

    const temperatureScale = Gtk.Scale.new_with_range(
        Gtk.Orientation.HORIZONTAL,
        1000,
        10000,
        100,
    );
    temperatureScale.hexpand = true;
    temperatureScale.add_css_class("slider-control");
    temperatureScale.set_value(nightLightService.color_temperature);

    const temperatureValue = new Gtk.Label({
        label: `${nightLightService.color_temperature}K`,
        widthChars: 6,
    });

    temperatureScale.connect("value-changed", () => {
        const temperature = Math.round(temperatureScale.get_value());
        temperatureValue.label = `${temperature}K`;
        nightLightService.setNightLightTemperature(temperature);
    });

    temperatureBox.append(temperatureScale);
    temperatureBox.append(temperatureValue);

    const resetTemperatureButton = new Gtk.Button({
        label: "Reset",
        tooltipText: "Reset color temperature to 3500K",
    });
    resetTemperatureButton.connect("clicked", () => {
        temperatureScale.set_value(3500);
        temperatureValue.label = "3500K";
        nightLightService.setNightLightTemperature(3500);
    });
    temperatureBox.append(resetTemperatureButton);

    const modeBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    modeBox.append(new Gtk.Label({
        label: "Mode:",
        halign: Gtk.Align.START,
        hexpand: true,
    }));

    const modeCombo = new Gtk.ComboBoxText();
    modeCombo.append("off", "Off");
    modeCombo.append("on", "On");
    modeCombo.append("auto", "Automatic");
    modeCombo.activeId = nightLightService.night_light_mode;
    modeCombo.connect("changed", () => {
        if (modeCombo.activeId) {
            nightLightService.setNightLightMode(modeCombo.activeId);
        }
    });
    modeBox.append(modeCombo);

    const scheduleBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 6,
    });

    const scheduleToggleRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });
    scheduleToggleRow.append(new Gtk.Label({
        label: "Schedule",
        halign: Gtk.Align.START,
        hexpand: true,
    }));

    const scheduleSwitch = new Gtk.Switch({
        active: nightLightService.schedule_enabled,
        halign: Gtk.Align.END,
    });
    scheduleSwitch.connect("notify::active", () => {
        nightLightService.setScheduleEnabled(scheduleSwitch.get_active());
    });
    scheduleToggleRow.append(scheduleSwitch);
    scheduleBox.append(scheduleToggleRow);

    const scheduleTimesRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 10,
    });

    const timeOptions: Array<[string, string]> = [];
    for (let hour = 0; hour < 24; hour++) {
        for (const minute of [0, 30]) {
            const value = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
            timeOptions.push([value, value]);
        }
    }

    scheduleTimesRow.append(new Gtk.Label({ label: "Start", halign: Gtk.Align.START }));

    const startCombo = new Gtk.ComboBoxText();
    for (const [value, label] of timeOptions) {
        startCombo.append(value, label);
    }
    startCombo.activeId = nightLightService.getScheduleStart();
    startCombo.connect("changed", () => {
        if (startCombo.activeId) nightLightService.setScheduleStart(startCombo.activeId);
    });
    scheduleTimesRow.append(startCombo);

    scheduleTimesRow.append(new Gtk.Label({ label: "Stop", halign: Gtk.Align.END }));

    const stopCombo = new Gtk.ComboBoxText();
    for (const [value, label] of timeOptions) {
        stopCombo.append(value, label);
    }
    stopCombo.activeId = nightLightService.getScheduleStop();
    stopCombo.connect("changed", () => {
        if (stopCombo.activeId) nightLightService.setScheduleStop(stopCombo.activeId);
    });
    scheduleTimesRow.append(stopCombo);

    scheduleBox.append(scheduleTimesRow);

    nightLightService.connect("notify::night-light-enabled", () => {
        toggleSwitch.active = nightLightService.night_light_enabled;
    });
    nightLightService.connect("notify::color-temperature", () => {
        temperatureScale.set_value(nightLightService.color_temperature);
        temperatureValue.label = `${nightLightService.color_temperature}K`;
    });
    nightLightService.connect("notify::night-light-mode", () => {
        modeCombo.activeId = nightLightService.night_light_mode;
    });
    nightLightService.connect("notify::schedule-enabled", () => {
        scheduleSwitch.set_active(nightLightService.schedule_enabled);
    });
    nightLightService.connect("notify::night-light-schedule", () => {
        startCombo.activeId = nightLightService.getScheduleStart();
        stopCombo.activeId = nightLightService.getScheduleStop();
    });

    box.append(toggleBox);
    box.append(temperatureBox);
    box.append(modeBox);
    box.append(scheduleBox);

    return box;
}