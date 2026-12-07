crescendo, custom shell for Tiling Window Managers
 
## Bar
![Bar 1](screenshots/Bar.png)

## Menu
![Menu](screenshots/Menu.png)

## Notifications
![Notification](screenshots/Notification.png)

## Lock Screen
![Lock Screen](screenshots/LockScreen.png)

## Power Options 
![Power Settings](screenshots/Power-Options.png)

## Today
![Time & Calendar](screenshots/Settings-Today.png)

## Apps
![Time & Calendar](screenshots/Settings-Apps.png)

## Wallpaper 
![Wallpaper Settings](screenshots/Settings-Wallpaper.png)

## Mpris
![Wallpaper Settings](screenshots/Settings-Mpris.png)

## Power
![Power Options](screenshots/Settings-Power.png)

## About 
![About](screenshots/Settings-About.png)

## Preferences 
![Preferences](screenshots/Settings-Preferences.png)

## Desktop Context Menu
![Desktop Context Menu](screenshots/Desktop-Context-Menu.png)

## System Service
The Crescendo project now includes a comprehensive system service that provides real-time information about CPU, memory, and disk usage. The service updates at different frequencies:
- CPU usage: every second
- Memory usage: every 5 seconds  
- Disk usage: every 10 seconds

## System Settings Tab
A new System settings tab has been added which displays real-time graphs of CPU, memory, and disk usage along with statistics.

## Profile the application
GJS_ENABLE_PROFILER=1 ags run

## Bundle the package
ags bundle app.ts $HOME/.config/crescendo/crescendo