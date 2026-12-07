import Gtk from "gi://Gtk?version=4.0";
import { createBinding, createComputed } from "gnim";
import SystemService from "../../services/SystemService";
import { TimerManager } from "../../TimerManager";

export function SystemSettings() {
    const systemService = SystemService.get_default();
    
    // For the graphs, we'll store historical data points
    const cpuHistory: number[] = [];
    const memoryHistory: number[] = [];
    const diskHistory: number[] = [];
    const maxHistoryPoints = 100; // Keep last 100 data points
    
    // Timer manager for updating history
    const timerManager = new TimerManager();
    
    // Initialize the histories with some default values
    for (let i = 0; i < maxHistoryPoints; i++) {
        cpuHistory.push(0);
        memoryHistory.push(0);
        diskHistory.push(0);
    }
    
    // Update history every second
    timerManager.repeat(1000, () => {
        // Add new values to beginning of arrays and remove last element if needed
        cpuHistory.unshift(systemService.cpu_usage_raw);
        memoryHistory.unshift(systemService.memory_usage_raw);
        diskHistory.unshift(systemService.disk_usage_raw);
        
        if (cpuHistory.length > maxHistoryPoints) {
            cpuHistory.pop();
            memoryHistory.pop();
            diskHistory.pop();
        }
        
        // Force redraw of the drawing areas
        cpuDrawingArea.queue_draw();
        memoryDrawingArea.queue_draw();
        diskDrawingArea.queue_draw();
        return true;
    });

    // Create drawing areas for each graph
    const cpuDrawingArea = new Gtk.DrawingArea({
        hexpand: true,
        vexpand: true,
        cssName: "cpu-graph",
    });
    
    const memoryDrawingArea = new Gtk.DrawingArea({
        hexpand: true,
        vexpand: true,
        cssName: "memory-graph",
    });
    
    const diskDrawingArea = new Gtk.DrawingArea({
        hexpand: true,
        vexpand: true,
        cssName: "disk-graph",
    });

    // Set the drawing area's draw function for CPU
    cpuDrawingArea.set_draw_func((area, cr, width, height) => {
        // Clear the canvas with a light background
        cr.setSourceRGB(0.1, 0.1, 0.1);
        cr.paint();
        
        // Draw CPU usage graph
        if (cpuHistory.length > 0) {
            const maxCpu = 100;
            const padding = 5;
            const graphWidth = width - padding * 2;
            const graphHeight = height - padding * 2;
            
            // Draw grid lines
            cr.setSourceRGB(0.3, 0.3, 0.3);
            cr.setLineWidth(0.5);
            
            // Horizontal grid lines (every 20%)
            for (let i = 0; i <= 5; i++) {
                const y = padding + (graphHeight / 5) * i;
                cr.moveTo(padding, y);
                cr.lineTo(padding + graphWidth, y);
                cr.stroke();
            }
            
            // Vertical grid lines (every 10 points)
            for (let i = 0; i <= maxHistoryPoints / 10; i++) {
                const x = padding + (graphWidth / (maxHistoryPoints / 10)) * i;
                cr.moveTo(x, padding);
                cr.lineTo(x, padding + graphHeight);
                cr.stroke();
            }
            
            // Draw the CPU usage line
            cr.setLineWidth(2);
            cr.setSourceRGB(0.0, 0.7, 1.0); // Blue color
            
            if (cpuHistory.length > 1) {
                // Start drawing the line
                let x = padding;
                let y = padding + graphHeight - (cpuHistory[0] / maxCpu) * graphHeight;
                
                cr.moveTo(x, y);
                
                for (let i = 1; i < cpuHistory.length; i++) {
                    const value = cpuHistory[i];
                    x = padding + (i / maxHistoryPoints) * graphWidth;
                    y = padding + graphHeight - (value / maxCpu) * graphHeight;
                    cr.lineTo(x, y);
                }
                
                cr.stroke();
            }
            
            // Draw current CPU value text
            cr.setSourceRGB(1.0, 1.0, 1.0);
            cr.setFontSize(12);
            cr.moveTo(padding + 5, padding + 15);
            const cpuRawValue = systemService.cpu_usage_raw;
            cr.showText(`CPU: ${cpuRawValue.toFixed(1)}%`);
        }
    });

    // Set the drawing area's draw function for Memory
    memoryDrawingArea.set_draw_func((area, cr, width, height) => {
        // Clear the canvas with a light background
        cr.setSourceRGB(0.1, 0.1, 0.1);
        cr.paint();
        
        // Draw Memory usage graph
        if (memoryHistory.length > 0) {
            const maxCpu = 100;
            const padding = 5;
            const graphWidth = width - padding * 2;
            const graphHeight = height - padding * 2;
            
            // Draw grid lines
            cr.setSourceRGB(0.3, 0.3, 0.3);
            cr.setLineWidth(0.5);
            
            // Horizontal grid lines (every 20%)
            for (let i = 0; i <= 5; i++) {
                const y = padding + (graphHeight / 5) * i;
                cr.moveTo(padding, y);
                cr.lineTo(padding + graphWidth, y);
                cr.stroke();
            }
            
            // Vertical grid lines (every 10 points)
            for (let i = 0; i <= maxHistoryPoints / 10; i++) {
                const x = padding + (graphWidth / (maxHistoryPoints / 10)) * i;
                cr.moveTo(x, padding);
                cr.lineTo(x, padding + graphHeight);
                cr.stroke();
            }
            
            // Draw the Memory usage line
            cr.setLineWidth(2);
            cr.setSourceRGB(0.0, 1.0, 0.0); // Green color
            
            if (memoryHistory.length > 1) {
                // Start drawing the line
                let x = padding;
                let y = padding + graphHeight - (memoryHistory[0] / maxCpu) * graphHeight;
                
                cr.moveTo(x, y);
                
                for (let i = 1; i < memoryHistory.length; i++) {
                    const value = memoryHistory[i];
                    x = padding + (i / maxHistoryPoints) * graphWidth;
                    y = padding + graphHeight - (value / maxCpu) * graphHeight;
                    cr.lineTo(x, y);
                }
                
                cr.stroke();
            }
            
            // Draw current Memory value text
            cr.setSourceRGB(1.0, 1.0, 1.0);
            cr.setFontSize(12);
            cr.moveTo(padding + 5, padding + 15);
            const memRawValue = systemService.memory_usage_raw;
            cr.showText(`Memory: ${memRawValue.toFixed(1)}%`);
        }
    });

    // Set the drawing area's draw function for Disk
    diskDrawingArea.set_draw_func((area, cr, width, height) => {
        // Clear the canvas with a light background
        cr.setSourceRGB(0.1, 0.1, 0.1);
        cr.paint();
        
        // Draw Disk usage graph
        if (diskHistory.length > 0) {
            const maxCpu = 100;
            const padding = 5;
            const graphWidth = width - padding * 2;
            const graphHeight = height - padding * 2;
            
            // Draw grid lines
            cr.setSourceRGB(0.3, 0.3, 0.3);
            cr.setLineWidth(0.5);
            
            // Horizontal grid lines (every 20%)
            for (let i = 0; i <= 5; i++) {
                const y = padding + (graphHeight / 5) * i;
                cr.moveTo(padding, y);
                cr.lineTo(padding + graphWidth, y);
                cr.stroke();
            }
            
            // Vertical grid lines (every 10 points)
            for (let i = 0; i <= maxHistoryPoints / 10; i++) {
                const x = padding + (graphWidth / (maxHistoryPoints / 10)) * i;
                cr.moveTo(x, padding);
                cr.lineTo(x, padding + graphHeight);
                cr.stroke();
            }
            
            // Draw the Disk usage line
            cr.setLineWidth(2);
            cr.setSourceRGB(1.0, 0.6, 0.0); // Orange color
            
            if (diskHistory.length > 1) {
                // Start drawing the line
                let x = padding;
                let y = padding + graphHeight - (diskHistory[0] / maxCpu) * graphHeight;
                
                cr.moveTo(x, y);
                
                for (let i = 1; i < diskHistory.length; i++) {
                    const value = diskHistory[i];
                    x = padding + (i / maxHistoryPoints) * graphWidth;
                    y = padding + graphHeight - (value / maxCpu) * graphHeight;
                    cr.lineTo(x, y);
                }
                
                cr.stroke();
            }
            
            // Draw current Disk value text
            cr.setSourceRGB(1.0, 1.0, 1.0);
            cr.setFontSize(12);
            cr.moveTo(padding + 5, padding + 15);
            const diskRawValue = systemService.disk_usage_raw;
            cr.showText(`Disk: ${diskRawValue.toFixed(1)}%`);
        }
    });

    // Create the main container
    const systemSettings = (
        <box orientation={Gtk.Orientation.VERTICAL} spacing={10} cssName="system-settings">
            <label label="System Resource Usage" cssName="system-settings-title" hexpand={true} halign={Gtk.Align.START} />
            
            <box orientation={Gtk.Orientation.HORIZONTAL} spacing={10} cssName="system-graphs-container">
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5} hexpand={true} vexpand={true}>
                    <label label="CPU Usage" cssName="graph-title" hexpand={true} halign={Gtk.Align.START} />
                    <box cssName="cpu-graph-wrapper">
                        {cpuDrawingArea}
                    </box>
                </box>
                
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5} hexpand={true} vexpand={true}>
                    <label label="Memory Usage" cssName="graph-title" hexpand={true} halign={Gtk.Align.START} />
                    <box cssName="memory-graph-wrapper">
                        {memoryDrawingArea}
                    </box>
                </box>
                
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5} hexpand={true} vexpand={true}>
                    <label label="Disk Usage" cssName="graph-title" hexpand={true} halign={Gtk.Align.START} />
                    <box cssName="disk-graph-wrapper">
                        {diskDrawingArea}
                    </box>
                </box>
            </box>
            
            <box orientation={Gtk.Orientation.HORIZONTAL} spacing={10} cssName="system-info-container">
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5}>
                    <label label="CPU Usage" cssName="system-info-label" />
                    <label 
                        label={createBinding(systemService, "cpu-usage")} 
                        cssName="system-info-value" 
                    />
                </box>
                
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5}>
                    <label label="Memory Usage" cssName="system-info-label" />
                    <label 
                        label={createBinding(systemService, "memory-usage")} 
                        cssName="system-info-value" 
                    />
                </box>
                
                <box orientation={Gtk.Orientation.VERTICAL} spacing={5}>
                    <label label="Disk Usage" cssName="system-info-label" />
                    <label 
                        label={createBinding(systemService, "disk-usage")} 
                        cssName="system-info-value" 
                    />
                </box>
            </box>
        </box>
    );

    // Return the widget
    return systemSettings;
}