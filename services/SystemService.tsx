import GObject from "gi://GObject";
import { execAsync } from "ags/process";
import GLib from "gi://GLib";
import { TimerManager } from "../TimerManager";

const SystemServiceProperties = {
    'cpu-usage': GObject.ParamSpec.string(
        'cpu-usage',
        'CpuUsage',
        'CPU Usage',
        GObject.ParamFlags.READWRITE,
        '0%'
    ),
    'cpu-usage-raw': GObject.ParamSpec.double(
        'cpu-usage-raw',
        'CpuUsageRaw',
        'Raw CPU Usage',
        GObject.ParamFlags.READWRITE,
        0.0,
        100.0,
        0.0
    ),
    'memory-usage': GObject.ParamSpec.string(
        'memory-usage',
        'MemoryUsage',
        'Memory Usage',
        GObject.ParamFlags.READWRITE,
        '0%'
    ),
    'memory-usage-raw': GObject.ParamSpec.double(
        'memory-usage-raw',
        'MemoryUsageRaw',
        'Raw Memory Usage',
        GObject.ParamFlags.READWRITE,
        0.0,
        100.0,
        0.0
    ),
    'disk-usage': GObject.ParamSpec.string(
        'disk-usage',
        'DiskUsage',
        'Disk Usage',
        GObject.ParamFlags.READWRITE,
        '0%'
    ),
    'disk-usage-raw': GObject.ParamSpec.double(
        'disk-usage-raw',
        'DiskUsageRaw',
        'Raw Disk Usage',
        GObject.ParamFlags.READWRITE,
        0.0,
        100.0,
        0.0
    )
};

const cpuUpdateTimer = 1000; // Update every second
const memoryUpdateTimer = 5000; // Update every 5 seconds (less frequent)
const diskUpdateTimer = 10000; // Update every 10 seconds (even less frequent)

class InternalSystemService extends GObject.Object {
    static instance: InternalSystemService;
    static get_default() {
        if (!this.instance) this.instance = new InternalSystemService();
        return this.instance;
    }

    cpu_usage = '0%';
    cpu_usage_raw = 0.0;
    memory_usage = '0%';
    memory_usage_raw = 0.0;
    disk_usage = '0%';
    disk_usage_raw = 0.0;
    private readonly timers = new TimerManager();
    private lastCpuTimes: { user: number; nice: number; system: number; idle: number; iowait: number; irq: number; softirq: number; steal: number; } | null = null;

    constructor() {
        super();
        
        this.updateCpuUsage();
        this.updateMemoryUsage();
        this.updateDiskUsage();
        
        this.timers.repeat(cpuUpdateTimer, () => {
            this.updateCpuUsage();
            return true;
        });
        
        this.timers.repeat(memoryUpdateTimer, () => {
            this.updateMemoryUsage();
            return true;
        });
        
        this.timers.repeat(diskUpdateTimer, () => {
            this.updateDiskUsage();
            return true;
        });
    }

    updateCpuUsage() {
        execAsync(['bash', '-c', 'cat /proc/stat | grep "^cpu "']).then((output) => {
            const cpuStats = output.trim().split(/\s+/);
            
            // Parse CPU stats: user, nice, system, idle, iowait, irq, softirq, steal
            const cpuTimes = {
                user: parseInt(cpuStats[1]),
                nice: parseInt(cpuStats[2]),
                system: parseInt(cpuStats[3]),
                idle: parseInt(cpuStats[4]),
                iowait: parseInt(cpuStats[5]),
                irq: parseInt(cpuStats[6]),
                softirq: parseInt(cpuStats[7]),
                steal: parseInt(cpuStats[8])
            };

            // Check if we have valid stats
            if (isNaN(cpuTimes.user) || isNaN(cpuTimes.nice) || isNaN(cpuTimes.system) || 
                isNaN(cpuTimes.idle) || isNaN(cpuTimes.iowait) || isNaN(cpuTimes.irq) || 
                isNaN(cpuTimes.softirq) || isNaN(cpuTimes.steal)) {
                print("Warning: Invalid CPU stats received");
                return;
            }

            if (this.lastCpuTimes) {
                // Calculate total time since last update
                const totalOld = 
                    this.lastCpuTimes.user + 
                    this.lastCpuTimes.nice + 
                    this.lastCpuTimes.system + 
                    this.lastCpuTimes.idle + 
                    this.lastCpuTimes.iowait + 
                    this.lastCpuTimes.irq + 
                    this.lastCpuTimes.softirq + 
                    this.lastCpuTimes.steal;
                
                const totalNew = 
                    cpuTimes.user + 
                    cpuTimes.nice + 
                    cpuTimes.system + 
                    cpuTimes.idle + 
                    cpuTimes.iowait + 
                    cpuTimes.irq + 
                    cpuTimes.softirq + 
                    cpuTimes.steal;

                // Calculate idle time since last update
                const idleOld = this.lastCpuTimes.idle;
                const idleNew = cpuTimes.idle;

                const totalDiff = totalNew - totalOld;
                const idleDiff = idleNew - idleOld;

                if (totalDiff > 0) {
                    const usagePercent = ((totalDiff - idleDiff) / totalDiff) * 100;
                    this.cpu_usage_raw = Math.round(usagePercent * 100) / 100; // Round to 2 decimal places
                    this.cpu_usage = `${this.cpu_usage_raw}%`;
                } else {
                    // If there's no difference, set usage to 0%
                    this.cpu_usage_raw = 0.0;
                    this.cpu_usage = '0%';
                }
            }

            this.lastCpuTimes = cpuTimes;
            this.notify('cpu-usage');
            this.notify('cpu-usage-raw');
        }).catch((error) => {
            print(`Error getting CPU usage: ${error}`);
            // Reset to default values on error
            this.cpu_usage_raw = 0.0;
            this.cpu_usage = '0%';
            this.notify('cpu-usage');
            this.notify('cpu-usage-raw');
        });
    }

    updateMemoryUsage() {
        execAsync(['bash', '-c', 'free | grep "^Mem:"']).then((output) => {
            const memStats = output.trim().split(/\s+/);
            
            // Parse memory stats: total, used, free, shared, buff/cache, available
            const total = parseInt(memStats[1]);
            const used = parseInt(memStats[2]);
            
            if (!isNaN(total) && !isNaN(used) && total > 0) {
                const usagePercent = (used / total) * 100;
                this.memory_usage_raw = Math.round(usagePercent * 100) / 100; // Round to 2 decimal places
                this.memory_usage = `${this.memory_usage_raw}%`;
            } else {
                this.memory_usage_raw = 0.0;
                this.memory_usage = '0%';
            }
            
            this.notify('memory-usage');
            this.notify('memory-usage-raw');
        }).catch((error) => {
            print(`Error getting memory usage: ${error}`);
            // Reset to default values on error
            this.memory_usage_raw = 0.0;
            this.memory_usage = '0%';
            this.notify('memory-usage');
            this.notify('memory-usage-raw');
        });
    }

    updateDiskUsage() {
        execAsync(['bash', '-c', 'df -h / | tail -1']).then((output) => {
            const diskStats = output.trim().split(/\s+/);
            
            // Parse disk stats: filesystem, size, used, available, use%, mounted on
            const usagePercentStr = diskStats[4].replace('%', '');
            const usagePercent = parseFloat(usagePercentStr);
            
            if (!isNaN(usagePercent)) {
                this.disk_usage_raw = Math.round(usagePercent * 100) / 100; // Round to 2 decimal places
                this.disk_usage = `${this.disk_usage_raw}%`;
            } else {
                this.disk_usage_raw = 0.0;
                this.disk_usage = '0%';
            }
            
            this.notify('disk-usage');
            this.notify('disk-usage-raw');
        }).catch((error) => {
            print(`Error getting disk usage: ${error}`);
            // Reset to default values on error
            this.disk_usage_raw = 0.0;
            this.disk_usage = '0%';
            this.notify('disk-usage');
            this.notify('disk-usage-raw');
        });
    }
}

export default GObject.registerClass({ Properties: SystemServiceProperties }, InternalSystemService) as unknown as typeof InternalSystemService;