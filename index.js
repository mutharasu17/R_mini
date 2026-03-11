/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import notifee, { EventType } from '@notifee/react-native';

// Handle background events (like the STOP button)
notifee.onBackgroundEvent(async ({ type, detail }) => {
    const { notification, pressAction } = detail;

    // Check if the user pressed the 'STOP' action
    if (type === EventType.ACTION_PRESS && pressAction.id === 'stop-service') {
        // Remove the notification
        await notifee.stopForegroundService();
        if (notification?.id) {
            await notifee.cancelNotification(notification.id);
        }
    }
});

AppRegistry.registerComponent(appName, () => App);
