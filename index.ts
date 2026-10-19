// English only (user decision): must run before anything reads Locale.getDefault().
import '@ivy/wallet/EnglishOnly';

import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderLogic';
import '@ivy/drivebackup/work/DriveAutoBackupScheduler';

import { widgetTaskHandler } from '@ivy/wallet/IvyAndroidApp';
import App from './src/App';

registerRootComponent(App);
registerWidgetTaskHandler(widgetTaskHandler);
