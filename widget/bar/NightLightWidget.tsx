import { Gtk } from "ags/gtk4"
import { createBinding, createComputed } from "gnim"
import NightLightService from "../../services/NightLightService"

export function NightLightWidget() {
    const nightLightService = NightLightService.get_default();

    const enabled = createBinding(nightLightService, "night_light_enabled");
    const icon = createComputed(() => enabled() ? "󰖔" : "󰖙");
    const tooltip = createComputed(() =>
        enabled() ? "Night light: On" : "Night light: Off"
    );
    const classes = createBinding(nightLightService, "night_light_enabled")((enabled): string[] =>
        enabled
            ? ["night-light-icon", "night-light-icon-active"]
            : ["night-light-icon"]
    );

    return (
        <box
            $={(self: Gtk.Box) => {
                const gesture = new Gtk.GestureClick();
                gesture.connect("released", () => nightLightService.toggleNightLight());
                self.add_controller(gesture);
            }}
            cssName="night-light-container"
            tooltipText={tooltip}
        >
            <label
                label={icon}
                cssClasses={classes}
                vexpand
                valign={Gtk.Align.CENTER}
                hexpand
                halign={Gtk.Align.CENTER}
            />
        </box>
    );
}