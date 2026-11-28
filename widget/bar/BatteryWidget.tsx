import { Gtk } from "ags/gtk4"
import AstalBattery from "gi://AstalBattery"
import { createBinding, createState, onCleanup } from "ags"
import AsusBatteryChargeLimitService from "../../services/AsusBatteryChargeLimitService"

export function BatteryWidget() {

    const asusBatteryChargeLimitService = AsusBatteryChargeLimitService.get_default();

    const [batteryText, setBatteryText] = createState("");

    const battery = AstalBattery.get_default()

    const percent = createBinding(battery, "percentage",)((p) => `${Math.floor(p * 100)}%`)

    const percentBinding = createBinding(battery, "percentage",)

    const timeToEmpty = createBinding(battery, "time_to_empty",)((t) => {
        if (t === -1) {
            return "Calculating..."
        }
        const hours = Math.floor(t / 3600)
        const minutes = Math.floor((t % 3600) / 60)
        return `${hours}h ${minutes}m`
    })

    const formatTime = (t: any) => {
        if (t === -1 || !t) {
            return "...";
        }
        const hours = Math.floor(t / 3600);
        const minutes = Math.floor((t % 3600) / 60);
        return `${hours}h ${minutes}m`;
    };

    const timeToFull = createBinding(battery, "time_to_full",)((t) => formatTime(t))

    const energyRate = createBinding(battery, "energyRate",)((w) => `${Math.floor(w)}W`);

    const updateBatteryText = () => {
        switch (battery.state) {
            case AstalBattery.State.CHARGING:
                setBatteryText(formatTime(battery.timeToFull));
                break;
            case AstalBattery.State.DISCHARGING:
                setBatteryText(formatTime(battery.timeToEmpty));
                break;
            case AstalBattery.State.EMPTY:
                setBatteryText("Empty");
                break;
            case AstalBattery.State.FULLY_CHARGED:
                setBatteryText("Charged");
                break;
            case AstalBattery.State.PENDING_CHARGE:
            case AstalBattery.State.PENDING_DISCHARGE:
                setBatteryText("Optimized");
                break;
            default:
                setBatteryText("");
        }
    };

    updateBatteryText();

    battery.connect("notify::state", updateBatteryText);
    battery.connect("notify::time-to-full", updateBatteryText);
    battery.connect("notify::time-to-empty", updateBatteryText);
    battery.connect("notify::energy-rate", updateBatteryText);

    const batteryTooltip = createBinding(battery, "state",)((s) => {
        let tooltip = "";
        let battery_state = ""

        switch (s) {
            case AstalBattery.State.CHARGING:
                battery_state = "Charging"
                break
            case AstalBattery.State.DISCHARGING:
                battery_state = "Discharging"
                break
            case AstalBattery.State.EMPTY:
                battery_state = "Empty"
                break
            case AstalBattery.State.FULLY_CHARGED:
                battery_state = "Fully Charged"
                break
            case AstalBattery.State.PENDING_CHARGE:
                battery_state = "Pending Charge"
                break
            case AstalBattery.State.PENDING_DISCHARGE:
                battery_state = "Pending Discharge"
                break
            default:
                battery_state = "Unknown Status"
        }

        tooltip = `<b>State:</b> ${battery_state} \n<b>Percentage:</b> ${percent.peek()} \n<b>Time to Empty:</b> ${timeToEmpty.peek()} \n<b>Time to Full:</b> ${timeToFull.peek()}\n<b>Energy Rate:</b> ${energyRate.peek()}`

        return tooltip;

    })

    // Create a box that shows time to empty/full, percentage and wattage based on battery state
    const batteryInfoBox = <box cssName="battery-info" orientation={Gtk.Orientation.VERTICAL} halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER} hexpand={true} spacing={5}>
        <box orientation={Gtk.Orientation.HORIZONTAL} halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER} hexpand={true} spacing={5}>
            <label cssName="battery-percent" halign={Gtk.Align.CENTER} hexpand={false} label={percent.peek()} />
            <label cssName="battery-wattage" halign={Gtk.Align.CENTER} hexpand={false} label={energyRate.peek()} />
        </box>
        <label cssName="battery-time" halign={Gtk.Align.CENTER} hexpand={false} label={batteryText} />
    </box>

    // Create popover content
    const chargeLimitBinding = createBinding(asusBatteryChargeLimitService, "charge_limit");
    
    const popoverContent = (
        <box cssName="battery-cap-content" orientation={Gtk.Orientation.VERTICAL} spacing={10}>
            <box orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                <label label="Battery Charging Cap" cssName="battery-cap-title" halign={Gtk.Align.START} />
            </box>

            <box orientation={Gtk.Orientation.VERTICAL} spacing={6}>
                <box orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                    <label label="Charge to :" cssName="battery-cap-label" halign={Gtk.Align.START} />
                    <label label={chargeLimitBinding.as(v => `${v}%`)} cssName="battery-cap-value" halign={Gtk.Align.END} />
                </box>
                
                <box orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                    <button label="60%" cssName="battery-cap-button" onClicked={() => asusBatteryChargeLimitService.setChargeLimit(60)} />
                    <button label="80%" cssName="battery-cap-button" onClicked={() => asusBatteryChargeLimitService.setChargeLimit(80)} />
                    <button label="100%" cssName="battery-cap-button" onClicked={() => asusBatteryChargeLimitService.setChargeLimit(100)} />
                </box>
            </box>
        </box>
    )

    return (
        <box
            cssName="battery-container"
            orientation={Gtk.Orientation.VERTICAL}
            halign={Gtk.Align.CENTER}
            valign={Gtk.Align.CENTER}
            hexpand={true}
            tooltipMarkup={batteryTooltip}
            widthRequest={30}
            $={(self: Gtk.Box) => {
                const popover = new Gtk.Popover({
                    has_arrow: true,
                    position: Gtk.PositionType.LEFT,
                });
                popover.set_parent(self);

                popover.set_child(popoverContent);

                const gesture = new Gtk.GestureClick()
                gesture.connect("released", () => popover.popup())
                self.add_controller(gesture)

                onCleanup(() => popover.unparent())
            }}
        >
            <levelbar
                heightRequest={80}
                orientation={Gtk.Orientation.VERTICAL}
                hexpand={false}
                vexpand={false}
                cssName={"battery-bar"}
                value={percentBinding.as(v => v)}
            />
            {batteryInfoBox}
        </box>
    )
}